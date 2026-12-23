import { AttendanceEntry } from '@/components/attendance/AttendanceEntry';
import { church } from '@churchos/church-config';

export const metadata = { title: `Attendance — ${church.name}` };

export default function PortalAttendancePage() {
  return <AttendanceEntry />;
}
