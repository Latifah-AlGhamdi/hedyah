# Gmail verification bridge for Hedyah

This Apps Script sends Hedyah's account-verification messages through the owner's Gmail account. It uses HTTPS, so it works with Render's free web service without adding a postal address to the email.

## Setup

1. Sign in to the Gmail account that should send Hedyah verification emails and create a project at [script.google.com](https://script.google.com/).
2. Replace the contents of `Code.gs` with the contents of this folder's `Code.gs`.
3. Select `initializeMailBridgeSecret` in the function menu and click **Run**. In the execution log, copy the generated `GOOGLE_MAIL_BRIDGE_SECRET`. Keep it private.
4. Select `authorizeMailSender` and click **Run**. Review and approve Google's permission for the script to send email from this account.
5. Click **Deploy > New deployment > Web app**. Set **Execute as** to your account and **Who has access** to **Anyone**, then deploy and copy the web-app URL ending in `/exec`.
6. In Render, open the `hedyah-api` service's **Environment** page and add:
   - `GOOGLE_MAIL_BRIDGE_URL`: the `/exec` URL from step 5.
   - `GOOGLE_MAIL_BRIDGE_SECRET`: the secret from step 3.
7. Save the Render variables and wait for the API to redeploy.

Do not share the generated secret. Apps Script's consumer Gmail quota is 100 email recipients per day; this is intended for low-volume testing.
