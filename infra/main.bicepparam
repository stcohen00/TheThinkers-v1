using './main.bicep'

param baseName = readEnvironmentVariable('BASE_NAME')
param acrName = readEnvironmentVariable('ACR_NAME')
param cosmosAccountName = readEnvironmentVariable('COSMOS_ACCOUNT')
param image = readEnvironmentVariable('IMAGE')
param azureOpenAIAccountName = readEnvironmentVariable('AOAI_ACCOUNT')
param azureOpenAIModel = readEnvironmentVariable('AOAI_MODEL')
param azureOpenAIModelVersion = readEnvironmentVariable('AOAI_MODEL_VERSION')
param azureOpenAISku = readEnvironmentVariable('AOAI_SKU', 'GlobalStandard')
param azureOpenAICapacity = int(readEnvironmentVariable('AOAI_CAPACITY', '10'))
param apiKeys = readEnvironmentVariable('API_KEYS')
