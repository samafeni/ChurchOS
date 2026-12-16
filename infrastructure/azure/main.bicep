// ChurchOS on Azure — everything the app needs, in one resource group.
//
// Security model
// - PostgreSQL has NO public endpoint: it lives on a private subnet and is
//   reachable only from the Container Apps environment.
// - Secrets live only in Key Vault. The apps read them with a managed
//   identity — no passwords in code, images, or app settings.
// - Images are pulled from a private registry with the same identity
//   (registry admin user disabled).
// - HTTPS-only ingress.
//
// Deploy with infrastructure/azure/deploy.sh (it creates secrets first).

targetScope = 'resourceGroup'

@description('Azure region. UK South keeps member data in the UK.')
param location string = 'uksouth'

@description('Short name used in resource names.')
param prefix string = 'churchos'

@description('Object ID of the person running the deployment (gets Key Vault secrets access for re-reading secrets on redeploy).')
param deployerPrincipalId string

// Secret values. deploy.sh generates them on the first run and re-reads the
// existing ones from Key Vault on later runs, so redeploys never rotate them
// by accident. They are only ever written into Key Vault.
@secure()
param dbAdminPassword string
@secure()
param jwtAccessSecret string
@secure()
param jwtRefreshSecret string
@description('Client secret of the "ChurchOS Mail" app registration.')
@secure()
param graphClientSecret string

@description('Container images. deploy.sh passes the currently running ones so a redeploy never rolls them back.')
param apiImage string = 'mcr.microsoft.com/k8se/quickstart:latest'
param webImage string = 'mcr.microsoft.com/k8se/quickstart:latest'

@description('Public website address used for links in emails and for CORS. Empty = the Azure test address.')
param frontendUrl string = ''

@description('Sender mailbox and pastoral alert address for email.')
param mailFrom string = 'hello@rccgcarlisle.org'
param pastoralAlertEmail string = 'pastor@rccgcarlisle.org'

@description('Entra app registration (client) ID of "ChurchOS Mail".')
param graphClientId string = '58f60c61-3105-4df7-a0db-4aa0825d1c88'

@description('Availability zone for the database. Pinned because letting Azure choose can fail with SkuNotAvailable when a zone has no capacity.')
@allowed([ '1', '2', '3' ])
param dbZone string = '1'

param whatsappCommunityLink string = 'https://chat.whatsapp.com/EvqeSAnlJ6mCsoXNFLmHEj'

@description('Which church this deployment serves (packages/church-config). Church 1 is carlisle.')
param churchId string = 'carlisle'

@description('Bunny Stream library for sermon videos; empty if the church uses YouTube only.')
param bunnyLibraryId string = '707055'

var suffix = uniqueString(resourceGroup().id)
var tags = { app: 'churchos', environment: 'production' }
var apiAppName = 'ca-${prefix}-api'
var webAppName = 'ca-${prefix}-web'
var placeholderImage = 'mcr.microsoft.com/k8se/quickstart:latest'

// Built-in role definition IDs
var roleAcrPull = '7f951dda-4ed3-4680-a7ca-43fe172d538d'
var roleKvSecretsUser = '4633458b-17de-408a-b874-0445c86b69e6'
var roleKvSecretsOfficer = 'b86a8fe4-44ce-4948-aee5-eccb2c155cd7'

// ---------------------------------------------------------------- logging
resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-${prefix}'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
    // Hard cap on log volume so a noisy bug can't eat the credit.
    workspaceCapping: { dailyQuotaGb: json('0.2') }
  }
}

// ---------------------------------------------------------------- network
resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: 'vnet-${prefix}'
  location: location
  tags: tags
  properties: {
    addressSpace: { addressPrefixes: [ '10.40.0.0/16' ] }
    subnets: [
      {
        name: 'snet-apps'
        properties: {
          addressPrefix: '10.40.0.0/23'
          delegations: [ { name: 'apps', properties: { serviceName: 'Microsoft.App/environments' } } ]
        }
      }
      {
        name: 'snet-db'
        properties: {
          addressPrefix: '10.40.2.0/24'
          delegations: [ { name: 'pg', properties: { serviceName: 'Microsoft.DBforPostgreSQL/flexibleServers' } } ]
        }
      }
    ]
  }
}

resource pgDnsZone 'Microsoft.Network/privateDnsZones@2024-06-01' = {
  name: '${prefix}.private.postgres.database.azure.com'
  location: 'global'
  tags: tags
}

resource pgDnsLink 'Microsoft.Network/privateDnsZones/virtualNetworkLinks@2024-06-01' = {
  parent: pgDnsZone
  name: 'link-${vnet.name}'
  location: 'global'
  properties: {
    registrationEnabled: false
    virtualNetwork: { id: vnet.id }
  }
}

// ---------------------------------------------------------------- database
resource postgres 'Microsoft.DBforPostgreSQL/flexibleServers@2024-08-01' = {
  name: 'psql-${prefix}-${suffix}'
  location: location
  tags: tags
  sku: { name: 'Standard_B1ms', tier: 'Burstable' }
  properties: {
    version: '16'
    availabilityZone: dbZone
    administratorLogin: 'churchosadmin'
    administratorLoginPassword: dbAdminPassword
    storage: { storageSizeGB: 32, autoGrow: 'Enabled' }
    backup: { backupRetentionDays: 7, geoRedundantBackup: 'Disabled' }
    highAvailability: { mode: 'Disabled' }
    network: {
      delegatedSubnetResourceId: '${vnet.id}/subnets/snet-db'
      privateDnsZoneArmResourceId: pgDnsZone.id
      publicNetworkAccess: 'Disabled'
    }
  }
  dependsOn: [ pgDnsLink ]
}

resource database 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2024-08-01' = {
  parent: postgres
  name: 'churchos'
  properties: { charset: 'UTF8', collation: 'en_GB.utf8' }
}

// ---------------------------------------------------------------- identity + secrets
resource appIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-${prefix}-apps'
  location: location
  tags: tags
}

resource vault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: 'kv-${prefix}-${take(suffix, 8)}'
  location: location
  tags: tags
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 30
    enablePurgeProtection: true
    publicNetworkAccess: 'Enabled' // data access still requires an Entra identity with a role
  }
}

var databaseUrl = 'postgresql://churchosadmin:${uriComponent(dbAdminPassword)}@${postgres.properties.fullyQualifiedDomainName}:5432/churchos?sslmode=require'

resource secretDatabaseUrl 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'database-url'
  properties: { value: databaseUrl, contentType: 'PostgreSQL connection string' }
}
resource secretDbAdminPassword 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'db-admin-password'
  properties: { value: dbAdminPassword }
}
resource secretJwtAccess 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'jwt-access-secret'
  properties: { value: jwtAccessSecret }
}
resource secretJwtRefresh 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'jwt-refresh-secret'
  properties: { value: jwtRefreshSecret }
}
resource secretGraph 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'graph-client-secret'
  properties: { value: graphClientSecret, contentType: 'ChurchOS Mail app registration secret' }
}

resource kvAppsCanRead 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: vault
  name: guid(vault.id, appIdentity.id, roleKvSecretsUser)
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleKvSecretsUser)
    principalId: appIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource kvDeployerCanWrite 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: vault
  name: guid(vault.id, deployerPrincipalId, roleKvSecretsOfficer)
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleKvSecretsOfficer)
    principalId: deployerPrincipalId
    principalType: 'User'
  }
}

// ---------------------------------------------------------------- registry
resource registry 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: 'cr${prefix}${suffix}'
  location: location
  tags: tags
  sku: { name: 'Basic' }
  properties: { adminUserEnabled: false }
}

resource acrAppsCanPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: registry
  name: guid(registry.id, appIdentity.id, roleAcrPull)
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleAcrPull)
    principalId: appIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// ---------------------------------------------------------------- container apps
resource appsEnv 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: 'cae-${prefix}'
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
    vnetConfiguration: {
      infrastructureSubnetId: '${vnet.id}/subnets/snet-apps'
      internal: false
    }
    workloadProfiles: [ { name: 'Consumption', workloadProfileType: 'Consumption' } ]
    zoneRedundant: false
  }
}

var webUrl = empty(frontendUrl) ? 'https://${webAppName}.${appsEnv.properties.defaultDomain}' : frontendUrl

// Key Vault references shared by the API app and the migration job.
var kvSecretRefs = [
  { name: 'database-url', keyVaultUrl: '${vault.properties.vaultUri}secrets/database-url', identity: appIdentity.id }
  { name: 'jwt-access-secret', keyVaultUrl: '${vault.properties.vaultUri}secrets/jwt-access-secret', identity: appIdentity.id }
  { name: 'jwt-refresh-secret', keyVaultUrl: '${vault.properties.vaultUri}secrets/jwt-refresh-secret', identity: appIdentity.id }
  { name: 'graph-client-secret', keyVaultUrl: '${vault.properties.vaultUri}secrets/graph-client-secret', identity: appIdentity.id }
]

var usingPlaceholderApi = apiImage == placeholderImage

resource apiApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: apiAppName
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${appIdentity.id}': {} }
  }
  properties: {
    environmentId: appsEnv.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: usingPlaceholderApi ? 80 : 3003
        transport: 'auto'
        allowInsecure: false
      }
      registries: [ { server: registry.properties.loginServer, identity: appIdentity.id } ]
      secrets: kvSecretRefs
    }
    template: {
      containers: [
        {
          name: 'api'
          image: apiImage
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: [
            { name: 'NODE_ENV', value: 'production' }
            { name: 'PORT', value: '3003' }
            { name: 'FRONTEND_URL', value: webUrl }
            { name: 'DATABASE_URL', secretRef: 'database-url' }
            { name: 'JWT_ACCESS_SECRET', secretRef: 'jwt-access-secret' }
            { name: 'JWT_REFRESH_SECRET', secretRef: 'jwt-refresh-secret' }
            { name: 'GRAPH_TENANT_ID', value: subscription().tenantId }
            { name: 'GRAPH_CLIENT_ID', value: graphClientId }
            { name: 'GRAPH_CLIENT_SECRET', secretRef: 'graph-client-secret' }
            { name: 'MAIL_FROM', value: mailFrom }
            { name: 'PASTORAL_ALERT_EMAIL', value: pastoralAlertEmail }
            { name: 'BUNNY_STREAM_LIBRARY_ID', value: bunnyLibraryId }
            { name: 'CHURCH_ID', value: churchId }
            { name: 'WHATSAPP_COMMUNITY_LINK', value: whatsappCommunityLink }
          ]
          probes: usingPlaceholderApi ? [] : [
            {
              type: 'Readiness'
              httpGet: { path: '/api/health', port: 3003 }
              initialDelaySeconds: 10
              periodSeconds: 30
            }
            {
              type: 'Liveness'
              tcpSocket: { port: 3003 }
              initialDelaySeconds: 20
              periodSeconds: 30
            }
          ]
        }
      ]
      // One replica always on so logins never wait for a cold start.
      scale: { minReplicas: 1, maxReplicas: 2 }
    }
  }
  dependsOn: [ kvAppsCanRead, acrAppsCanPull, secretDatabaseUrl, secretJwtAccess, secretJwtRefresh, secretGraph, database ]
}

var usingPlaceholderWeb = webImage == placeholderImage

resource webApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: webAppName
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${appIdentity.id}': {} }
  }
  properties: {
    environmentId: appsEnv.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: usingPlaceholderWeb ? 80 : 3002
        transport: 'auto'
        allowInsecure: false
      }
      registries: [ { server: registry.properties.loginServer, identity: appIdentity.id } ]
    }
    template: {
      containers: [
        {
          name: 'web'
          image: webImage
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: [
            { name: 'NODE_ENV', value: 'production' }
            // Server-side rendering calls the API inside the environment.
            { name: 'API_INTERNAL_URL', value: 'http://${apiAppName}/api' }
          ]
          probes: usingPlaceholderWeb ? [] : [
            {
              type: 'Liveness'
              tcpSocket: { port: 3002 }
              initialDelaySeconds: 20
              periodSeconds: 30
            }
          ]
        }
      ]
      scale: { minReplicas: 1, maxReplicas: 2 }
    }
  }
  dependsOn: [ acrAppsCanPull ]
}

// Runs database migrations + seed. Started by the deploy pipeline before a
// new API version goes live; also runnable by hand from the portal.
resource migrateJob 'Microsoft.App/jobs@2024-03-01' = {
  name: 'job-${prefix}-migrate'
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${appIdentity.id}': {} }
  }
  properties: {
    environmentId: appsEnv.id
    workloadProfileName: 'Consumption'
    configuration: {
      triggerType: 'Manual'
      replicaTimeout: 600
      replicaRetryLimit: 0
      manualTriggerConfig: { parallelism: 1, replicaCompletionCount: 1 }
      registries: [ { server: registry.properties.loginServer, identity: appIdentity.id } ]
      secrets: [ kvSecretRefs[0] ]
    }
    template: {
      containers: [
        {
          name: 'migrate'
          image: apiImage
          // Never runs on the placeholder image: the pipeline swaps in the real API image first.
          command: [ 'sh', '-c', 'npx prisma migrate deploy && npx prisma db seed' ]
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: [
            { name: 'DATABASE_URL', secretRef: 'database-url' }
            { name: 'CHURCH_ID', value: churchId }
          ]
        }
      ]
    }
  }
  dependsOn: [ kvAppsCanRead, acrAppsCanPull, secretDatabaseUrl, database ]
}

output resourceGroup string = resourceGroup().name
output keyVaultName string = vault.name
output registryName string = registry.name
output registryLoginServer string = registry.properties.loginServer
output postgresHost string = postgres.properties.fullyQualifiedDomainName
output apiAppName string = apiApp.name
output webAppName string = webApp.name
output migrateJobName string = migrateJob.name
output apiUrl string = 'https://${apiApp.properties.configuration.ingress.fqdn}'
output webUrl string = webUrl
output environmentDefaultDomain string = appsEnv.properties.defaultDomain
