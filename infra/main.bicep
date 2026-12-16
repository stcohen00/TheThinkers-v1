// Top-level orchestrator for TheThinkers MCP infrastructure.
// Deploys: User-assigned MI, ACR, Log Analytics + Container Apps env, Cosmos, AOAI,
// and the Container App itself. Grants the MI AcrPull + Cosmos + AOAI data-plane access.

targetScope = 'resourceGroup'

@description('Short prefix used to name resources, e.g. "thinkers-prod".')
@minLength(3)
@maxLength(20)
param baseName string

param location string = resourceGroup().location

@description('Globally-unique ACR name (5-50 lowercase alphanumerics).')
param acrName string

@description('Globally-unique Cosmos DB account name (3-44 lowercase alphanumerics or hyphens).')
param cosmosAccountName string

@description('Container image reference. Typically <acrLoginServer>/thethinkers:<tag>.')
param image string

@description('Globally-unique Azure OpenAI account name (5-50 lowercase alphanumerics).')
param azureOpenAIAccountName string

@description('Azure OpenAI model (e.g. gpt-4o-mini).')
param azureOpenAIModel string
param azureOpenAIModelVersion string
param azureOpenAISku string = 'GlobalStandard'

@description('Azure OpenAI model-specific capacity units.')
@minValue(1)
param azureOpenAICapacity int = 10

param azureOpenAIApiVersion string = '2024-10-21'

@description('Comma-separated bearer tokens accepted on /mcp.')
@secure()
@minLength(32)
param apiKeys string

param tags object = {
  app: 'thethinkers'
  managedBy: 'bicep'
}

module uami 'uami.bicep' = {
  name: 'uami'
  params: {
    name: '${baseName}-mi'
    location: location
    tags: tags
  }
}

module acr 'acr.bicep' = {
  name: 'acr'
  params: {
    name: acrName
    location: location
    tags: tags
    pullPrincipalId: uami.outputs.principalId
  }
}

module cosmos 'cosmos.bicep' = {
  name: 'cosmos'
  params: {
    accountName: cosmosAccountName
    location: location
    tags: tags
    dataPlanePrincipalId: uami.outputs.principalId
  }
}

module aoai 'aoai.bicep' = {
  name: 'aoai'
  params: {
    accountName: azureOpenAIAccountName
    location: location
    tags: tags
    model: azureOpenAIModel
    modelVersion: azureOpenAIModelVersion
    deploymentSku: azureOpenAISku
    capacity: azureOpenAICapacity
    dataPlanePrincipalId: uami.outputs.principalId
  }
}

module envModule 'containerEnv.bicep' = {
  name: 'env'
  params: {
    baseName: baseName
    location: location
    tags: tags
  }
}

module appModule 'containerApp.bicep' = {
  name: 'app'
  params: {
    appName: '${baseName}-app'
    location: location
    tags: tags
    environmentId: envModule.outputs.environmentId
    uamiId: uami.outputs.id
    uamiClientId: uami.outputs.clientId
    acrLoginServer: acr.outputs.loginServer
    image: image
    cosmosEndpoint: cosmos.outputs.cosmosEndpoint
    cosmosDatabase: cosmos.outputs.cosmosDatabase
    cosmosContainer: cosmos.outputs.cosmosContainer
    azureOpenAIEndpoint: aoai.outputs.endpoint
    azureOpenAIDeployment: aoai.outputs.deployment
    azureOpenAIApiVersion: azureOpenAIApiVersion
    apiKeys: apiKeys
  }
}

output appFqdn string = appModule.outputs.fqdn
output mcpEndpoint string = 'https://${appModule.outputs.fqdn}/mcp'
output uamiPrincipalId string = uami.outputs.principalId
output acrLoginServer string = acr.outputs.loginServer
output cosmosEndpoint string = cosmos.outputs.cosmosEndpoint
output aoaiEndpoint string = aoai.outputs.endpoint
output aoaiDeployment string = aoai.outputs.deployment
