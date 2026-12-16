param baseName string
param acrName string
param repository string

resource publisher 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${baseName}-release'
  location: resourceGroup().location
}

resource github 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: publisher
  name: 'github-prod'
  properties: {
    issuer: 'https://token.actions.githubusercontent.com'
    subject: 'repo:${repository}:environment:prod'
    audiences: [ 'api://AzureADTokenExchange' ]
  }
}

// Provision the pull identity and registry before the very first image push.
module runtime 'uami.bicep' = {
  name: 'bootstrap-runtime'
  params: {
    name: '${baseName}-mi'
  }
}

module registryModule 'acr.bicep' = {
  name: 'bootstrap-registry'
  params: {
    name: acrName
    pullPrincipalId: runtime.outputs.principalId
  }
}

var publisherRoles = [
  'b24988ac-6180-42a0-ab88-20f7382dd24c' // Contributor
  '8311e382-0749-4cb8-b61a-304f252e45ec' // AcrPush
]
resource permissions 'Microsoft.Authorization/roleAssignments@2022-04-01' = [for role in publisherRoles: {
  name: guid(resourceGroup().id, publisher.id, role)
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', role)
    principalId: publisher.properties.principalId
    principalType: 'ServicePrincipal'
  }
}]

// Only allow the two runtime grants made by the release, not arbitrary delegation.
resource grants 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(resourceGroup().id, publisher.id, 'runtime-grants')
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'f58310d9-a9f6-439a-9e8d-f62e7b41a168')
    principalId: publisher.properties.principalId
    principalType: 'ServicePrincipal'
    conditionVersion: '2.0'
    condition: '(!(ActionMatches{\'Microsoft.Authorization/roleAssignments/delete\'})) AND (!(ActionMatches{\'Microsoft.Authorization/roleAssignments/write\'}) OR (@Request[Microsoft.Authorization/roleAssignments:RoleDefinitionId] ForAnyOfAnyValues:GuidEquals {7f951dda-4ed3-4680-a7ca-43fe172d538d, 5e0bd9bd-7b93-4f28-af87-19fc36ad61ae} AND @Request[Microsoft.Authorization/roleAssignments:PrincipalId] GuidEquals ${runtime.outputs.principalId}))'
  }
}

output clientId string = publisher.properties.clientId
output registry string = registryModule.outputs.loginServer
