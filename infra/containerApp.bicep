param appName string
param location string = resourceGroup().location
param tags object = {}

param environmentId string
param uamiId string
param uamiClientId string

param acrLoginServer string
param image string

@description('Container port the app listens on.')
param targetPort int = 8080

@description('Cosmos endpoint (https://<acct>.documents.azure.com:443/).')
param cosmosEndpoint string
param cosmosDatabase string
param cosmosContainer string

@description('Azure OpenAI endpoint.')
param azureOpenAIEndpoint string
@description('Azure OpenAI deployment name.')
param azureOpenAIDeployment string
@description('Azure OpenAI api version.')
param azureOpenAIApiVersion string = '2024-10-21'

@description('Bearer tokens accepted on /mcp (comma-separated). Provide as deployment secret.')
@secure()
param apiKeys string

@minValue(1)
param minReplicas int = 1
@minValue(1)
// MCP transports are process-local.
param maxReplicas int = 1

resource app 'Microsoft.App/containerApps@2024-03-01' = {
  name: appName
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${uamiId}': {}
    }
  }
  properties: {
    managedEnvironmentId: environmentId
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: targetPort
        transport: 'auto'
        allowInsecure: false
      }
      registries: [
        {
          server: acrLoginServer
          identity: uamiId
        }
      ]
      secrets: [
        {
          name: 'api-keys'
          value: apiKeys
        }
      ]
    }
    template: {
      containers: [
        {
          name: 'thethinkers'
          image: image
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
          env: [
            { name: 'PORT', value: string(targetPort) }
            { name: 'LOG_LEVEL', value: 'info' }
            { name: 'AUTH_DISABLED', value: 'false' }
            { name: 'API_KEYS', secretRef: 'api-keys' }
            { name: 'STORAGE_DRIVER', value: 'cosmos' }
            { name: 'COSMOS_ENDPOINT', value: cosmosEndpoint }
            { name: 'COSMOS_DATABASE', value: cosmosDatabase }
            { name: 'COSMOS_CONTAINER', value: cosmosContainer }
            { name: 'LLM_PROVIDER', value: 'azure-openai' }
            { name: 'AZURE_OPENAI_ENDPOINT', value: azureOpenAIEndpoint }
            { name: 'AZURE_OPENAI_DEPLOYMENT', value: azureOpenAIDeployment }
            { name: 'AZURE_OPENAI_API_VERSION', value: azureOpenAIApiVersion }
            // No AZURE_OPENAI_API_KEY -> falls back to DefaultAzureCredential.
            { name: 'AZURE_CLIENT_ID', value: uamiClientId }
            { name: 'SEED_ON_START', value: 'true' }
          ]
          probes: [
            {
              type: 'Startup'
              httpGet: { path: '/healthz', port: targetPort }
              periodSeconds: 5
              failureThreshold: 60
            }
            {
              type: 'Liveness'
              httpGet: { path: '/healthz', port: targetPort }
              periodSeconds: 30
            }
            {
              type: 'Readiness'
              httpGet: { path: '/healthz', port: targetPort }
              periodSeconds: 10
            }
          ]
        }
      ]
      scale: {
        minReplicas: minReplicas
        maxReplicas: maxReplicas
        rules: [
          {
            name: 'http-rule'
            http: {
              metadata: { concurrentRequests: '50' }
            }
          }
        ]
      }
    }
  }
}

output fqdn string = app.properties.configuration.ingress.fqdn
output name string = app.name
