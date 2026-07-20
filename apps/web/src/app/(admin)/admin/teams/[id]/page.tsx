'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Container, Card, CardHeader, CardBody, Input, Button, Avatar, Badge, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import type { PersonSummary } from '@churchos/shared-types';

interface TeamMember {
  id: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
}

interface TeamDetail {
  id: string;
  name: string;
  hod: TeamMember | null;
  members: TeamMember[];
}

export default function AdminTeamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { portalFetch } = usePortalApi();

  const [team, setTeam] = useState<TeamDetail | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PersonSummary[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const load = useCallback(async () => {
    const data = await portalFetch<TeamDetail>(`/ministry-teams/${id}`);
    setTeam(data);
  }, [portalFetch, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSearch() {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const result = await portalFetch<{ data: PersonSummary[] }>(`/people?q=${encodeURIComponent(searchQuery)}&limit=5`);
      setSearchResults(result.data);
    } finally {
      setIsSearching(false);
    }
  }

  async function addMember(personId: string) {
    await portalFetch(`/ministry-teams/${id}/members`, { method: 'POST', body: JSON.stringify({ personId }) });
    setSearchResults((prev) => prev.filter((p) => p.id !== personId));
    await load();
  }

  async function removeMember(personId: string) {
    await portalFetch(`/ministry-teams/${id}/members/${personId}`, { method: 'DELETE' });
    await load();
  }

  async function makeHod(personId: string) {
    if (!confirm('Make this member the Head of Department? The current HOD keeps read-only access for 7 days.')) return;
    await portalFetch(`/ministry-teams/${id}/hod`, { method: 'POST', body: JSON.stringify({ personId }) });
    await load();
  }

  if (!team) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading team" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">{team.name}</h1>
        {team.hod ? (
          <p className="mt-1 text-sm text-ink-soft">
            HOD: {team.hod.firstName} {team.hod.lastName}
          </p>
        ) : (
          <Badge tone="gold" className="mt-2">No HOD assigned</Badge>
        )}
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Members</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          {team.members.length === 0 ? (
            <p className="text-sm text-ink-soft">No members yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {team.members.map((member) => {
                const isHod = team.hod?.id === member.id;
                return (
                  <li key={member.id} className="flex items-center justify-between gap-3 rounded-md border border-ink/10 p-3">
                    <div className="flex items-center gap-3">
                      <Avatar firstName={member.firstName} lastName={member.lastName} photoUrl={member.photoUrl} size="sm" />
                      <div>
                        <p className="font-medium text-ink">{member.firstName} {member.lastName}</p>
                        {isHod && <Badge tone="navy">HOD</Badge>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!isHod && (
                        <Button intent="secondary" size="sm" onClick={() => makeHod(member.id)}>
                          Make HOD
                        </Button>
                      )}
                      <Button intent="secondary" size="sm" onClick={() => removeMember(member.id)}>
                        Remove
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex flex-col gap-2 border-t border-ink/10 pt-4">
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  label="Find an existing person to add"
                  placeholder="Search by name or email"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
              </div>
              <div className="self-end">
                <Button type="button" intent="secondary" onClick={handleSearch} disabled={isSearching}>
                  {isSearching ? 'Searching…' : 'Search'}
                </Button>
              </div>
            </div>
            {searchResults.length > 0 && (
              <ul className="flex flex-col gap-2">
                {searchResults.map((result) => (
                  <li key={result.id} className="flex items-center justify-between rounded-md border border-ink/10 p-2">
                    <span className="text-sm text-ink">
                      {result.firstName} {result.lastName} · {result.email}
                    </span>
                    <Button size="sm" onClick={() => addMember(result.id)}>
                      Add
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardBody>
      </Card>
    </Container>
  );
}
