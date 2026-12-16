// Azure OpenAI resource with a chat deployment and managed identity role assignment.
// Outputs endpoint + deployment name for use by the Container App.

targetScope = 'resourceGroup'

param accountName string
param location string = resourceGroup().location
param tags object = {}

@description('Model deployment name.')
param model string
param modelVersion string
param deploymentSku string

@description('Model-specific quota units, not raw tokens per minute.')
@minValue(1)
param capacity int

@description('Principal ID of the UAMI that will access AOAI.')
param dataPlanePrincipalId string

resource account 'Microsoft.CognitiveServices/accounts@2024-10-01' = {
  name: accountName
  location: location
  tags: tags
  kind: 'OpenAI'
  sku: {
    name: 'S0'
  }
  properties: {
    customSubDomainName: accountName
    disableLocalAuth: true
    publicNetworkAccess: 'Enabled'
  }
}

// Chat model deployment
resource chat 'Microsoft.CognitiveServices/accounts/deployments@2024-10-01' = {
  parent: account
  name: model
  sku: {
    name: deploymentSku
    capacity: capacity
  }
  properties: {
    model: {
      format: 'OpenAI'
      name: model
      version: modelVersion
    }
  }
}

// Grant UAMI the "Cognitive Services OpenAI User" role on this account
resource roleAssignment 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: account
  name: guid(account.id, dataPlanePrincipalId, 'Cognitive Services OpenAI User')
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '5e0bd9bd-7b93-4f28-af87-19fc36ad61ae') // Cognitive Services OpenAI User
    principalId: dataPlanePrincipalId
    principalType: 'ServicePrincipal'
  }
}

output endpoint string = account.properties.endpoint
output deployment string = chat.name
output accountId string = account.id
