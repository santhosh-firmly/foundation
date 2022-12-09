# Foundation

## Unit Tests Environment setup.

1. For the Unit test to run, the following set of the variables has to be set in the environment.

    - STORAGE_ACCESS_KEY to be set to dev environment. This is needed for Blob accessor.
    - STORAGE_ACCOUNT to be set to dev environment. This is needed for Blob accessor.
    - KEY_VAULT_URI to be set to dev environment. This is needed for Auth.
    - AZURE_CLIENT_ID
    - AZURE_CLIENT_SECRET
    - AZURE_CLIENT_RESOURCE to be set to the dev shop app.
    - AZURE_TENANT_ID
    - IdentityRequiredGroupClaims
    - OrderServiceSqlUser
    - OrderServiceSqlPassword
    - OrderServiceSqlServer

2. In Azure, dev environment is used for testing purpose. Currently, devsqli6v2xe4aqlha4 is restricted for the access. Make sure to add your home client IP address, to make sure the access in granted either in the Azure portal or use Azure Data Studio, which will grant the client ip access during login.

3. devShopVault access policy for certificates is needed by the foundation unit test. AZURE_CLIENT_ID resource has to granted the certificate get permissons.
