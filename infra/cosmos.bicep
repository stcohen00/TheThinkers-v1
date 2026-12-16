// Provisions Cosmos DB (NoSQL) for TheThinkers MCP.
// - Serverless capacity (cheap; right-sized for a few hundred thinkers).
// - One database, one container partitioned on /id.
// - Local-auth disabled; access via Azure RBAC (DefaultAzureCredential).
// - SQL data-plane role assignment for a caller principal.

@description('Cosmos DB account name (3-44 lowercase alphanumerics or hyphens, globally unique).')
@minLength(3)
@maxLength(44)
param accountName string

@description('Azure region. Defaults to the resource group location.')
param location string = resourceGroup().location

@description('Database name.')
param databaseName string = 'thethinkers'

@description('Container name.')
param containerName string = 'thinkers'

@description('Object id of the principal (managed identity, user, or SP) that should be granted Cosmos data-plane access.')
param dataPlanePrincipalId string

@description('Tags applied to all resources.')
param tags object = {
  app: 'thethinkers'
  component: 'storage'
}

resource account 'Microsoft.DocumentDB/databaseAccounts@2024-05-15' = {
  name: accountName
  location: location
  tags: tags
  kind: 'GlobalDocumentDB'
  properties: {
    databaseAccountOfferType: 'Standard'
    consistencyPolicy: {
      defaultConsistencyLevel: 'Session'
    }
    locations: [
      {
        locationName: location
        failoverPriority: 0
        isZoneRedundant: false
      }
    ]
    capabilities: [
      { name: 'EnableServerless' }
    ]
    disableLocalAuth: true
    publicNetworkAccess: 'Enabled'
    minimalTlsVersion: 'Tls12'
    backupPolicy: {
      type: 'Continuous'
      continuousModeProperties: {
        tier: 'Continuous7Days'
      }
    }
  }
}

resource database 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2024-05-15' = {
  parent: account
  name: databaseName
  properties: {
    resource: {
      id: databaseName
    }
  }
}

resource container 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-05-15' = {
  parent: database
  name: containerName
  properties: {
    resource: {
      id: containerName
      partitionKey: {
        paths: [ '/id' ]
        kind: 'Hash'
      }
      indexingPolicy: {
        indexingMode: 'consistent'
        automatic: true
        includedPaths: [ { path: '/*' } ]
        excludedPaths: [ { path: '/"_etag"/?' } ]
      }
    }
  }
}

// Grant the calling principal the built-in Cosmos DB Built-in Data Contributor role
// on this database account (data-plane RBAC; works with DefaultAzureCredential).
var dataContributorRoleId = '00000000-0000-0000-0000-000000000002'

resource dataPlaneRole 'Microsoft.DocumentDB/databaseAccounts/sqlRoleAssignments@2024-05-15' = {
  parent: account
  name: guid(account.id, dataPlanePrincipalId, dataContributorRoleId)
  properties: {
    roleDefinitionId: '${account.id}/sqlRoleDefinitions/${dataContributorRoleId}'
    principalId: dataPlanePrincipalId
    scope: account.id
  }
}

output cosmosEndpoint string = account.properties.documentEndpoint
output cosmosAccountName string = account.name
output cosmosDatabase string = databaseName
output cosmosContainer string = containerName
