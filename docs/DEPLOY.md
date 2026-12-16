# Release TheThinkers on Azure

This is a manual, single-user release. Pushes do not deploy. The web UI,
REST API and MCP endpoint run together on Azure Container Apps. Cosmos DB
stores the thinker catalog, not conversations. Sessions remain in browser
storage. The Azure OpenAI deployment receives questions and debate history.

## 1. Bootstrap once per environment

Use a dedicated resource group in a subscription approved for the workload.
Choose a region supporting Container Apps, serverless Cosmos DB and your
Azure OpenAI model/version/SKU with available quota. Use a Chat Completions
model supporting custom temperature and the configured API version. Check data
residency before using GlobalStandard. Ensure Microsoft.App, ContainerRegistry,
ManagedIdentity, OperationalInsights, CognitiveServices and DocumentDB providers
are registered. The operator needs subscription deployment, group creation
and role assignment permissions. Use current Azure CLI, Bicep and GitHub CLI.

From the repository root in PowerShell, replace the example values:

```powershell
az login
az account set --subscription '<subscription-id>'
$region = 'eastus2'
$rg = 'rg-thinkers-prod'
$base = 'thinkers-prod'
$acr = 'replacewithuniqueacrname'
$repo = gh repo view --json nameWithOwner --jq .nameWithOwner
if (!$repo) { throw 'Sign in to GitHub and verify the repository.' }
$params = @("resourceGroupName=$rg", "baseName=$base", "acrName=$acr", "repository=$repo")
az deployment sub what-if --location $region --template-file infra\bootstrap.bicep --parameters @params
```

Review the target and changes before provisioning. The next command creates
billable infrastructure, including a Basic registry:

```powershell
az deployment sub create --name thinkers-prod-bootstrap --location $region `
  --template-file infra\bootstrap.bicep --parameters @params --query properties.outputs
```

Bootstrap creates the resource group, registry, runtime identity and a
separate GitHub publisher identity. Its federated subject is
`repo:<owner>/<repo>:environment:prod`. It has Contributor and AcrPush in the
dedicated group and conditional permission to grant only AcrPull and Cognitive
Services OpenAI User to the runtime identity. Do not put unrelated resources
in this group. Allow time for permissions to propagate before the first run.

## 2. Configure GitHub

Publish the complete release source, including the web project and lockfile,
REST router, scripts, Bicep modules and workflow. Create a GitHub **prod**
environment with deployment branch restrictions for the protected release
branch and required reviewers where available. Ensure the workflow is on the
default branch. Set these environment variables:

| Variable | Value |
| --- | --- |
| `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` | Bootstrap `clientId`, `tenantId`, `subscriptionId` outputs |
| `AZURE_RG`, `BASE_NAME`, `ACR_NAME` | Exact bootstrap values; region comes from the group |
| `COSMOS_ACCOUNT`, `AOAI_ACCOUNT` | Separate globally unique account names |
| `AOAI_MODEL`, `AOAI_MODEL_VERSION` | Available model name and model version, **not** the REST API version |
| `AOAI_SKU`, `AOAI_CAPACITY` | Optional; defaults `GlobalStandard` and `10` model-specific capacity units |

Create one **environment secret** `API_KEYS` containing a new random 32-byte
hex key from a password manager. Comma-separated keys support rotation. Do
not reuse a key ever embedded in a browser bundle. No Azure client secret,
storage key or model key is needed. Do not save compiled parameters: they
contain the access key.

## 3. Preview, then deploy on demand

In **Actions > TheThinkers production > Run workflow**, select the release
branch and `preview` (default). Review the Azure validation and what-if output.
Run again with `deploy` on the same reviewed commit. CLI equivalents:

```powershell
gh workflow run deploy.yml --ref main -f operation=preview
# After reviewing the preview and confirming the branch has not advanced:
gh workflow run deploy.yml --ref main -f operation=deploy
```

Both operations run the tests, build both applications, compile Bicep and
exercise the actual image with a temporary key and scripted provider.
Only `deploy` pushes the tested image, deploys by immutable digest and
provisions or updates the Container Apps environment, Log Analytics,
Cosmos account/database/container, Azure OpenAI account/model, runtime
permissions and app. Deployment is incremental, not a deletion or migration
of retired resources. The server restores missing default thinkers on startup
without overwriting existing entries.

The release checks the requested revision is ready, the website loads,
anonymous API access is denied, the authenticated roster has at least 17
thinkers, and a billable live debate returns four turns and an answer.
Open the HTTPS URL in the job summary and enter the private key. It stays
in page memory until reload. The same key authorizes MCP catalog changes.
Use a private browser profile; clearing the key does not erase local history.

## Operations and limits

- Public HTTPS ingress, authenticated APIs, public service endpoints with
  identity-based access. This is not a private-network or multi-user design.
- One warm replica keeps process-local MCP sessions together. Reconnect MCP
  clients after revisions or restarts. Long full-council requests can hit
  the Container Apps ingress timeout. Prefer a pair for initial verification.
- Costs include the registry, compute, logs, Cosmos consumption and model
  tokens. Monitor these in Azure. Review Container Apps revision logs and
  Azure deployment operations on failure. No automatic rollback occurs.
- To roll back the app, use a previous successful job's image digest in the
  Container Apps revision editor and verify the site and a debate again.
  This does not undo infrastructure or data changes. Reconcile the source
  before the next workflow run. Retain known-good images in the registry.
- For key rotation, add the new key first in `API_KEYS`, deploy, switch
  clients, then remove the old key and deploy again.
