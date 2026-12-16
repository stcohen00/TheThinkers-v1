targetScope = 'subscription'

param resourceGroupName string
param location string = deployment().location
param repository string
@minLength(3)
@maxLength(20)
param baseName string = 'thinkers-prod'
param acrName string

resource group 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: resourceGroupName
  location: location
}

module release 'releaseIdentity.bicep' = {
  scope: group
  name: 'release-bootstrap'
  params: {
    baseName: baseName
    acrName: acrName
    repository: repository
  }
}

output clientId string = release.outputs.clientId
output tenantId string = tenant().tenantId
output subscriptionId string = subscription().subscriptionId
output registry string = release.outputs.registry
