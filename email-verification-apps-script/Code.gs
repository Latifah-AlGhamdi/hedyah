function initializeMailBridgeSecret() {
  const properties = PropertiesService.getScriptProperties();
  if (properties.getProperty('MAIL_BRIDGE_SECRET')) {
    throw new Error('A mail bridge secret already exists. Do not replace it unless you also update Render.');
  }

  const secret = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();
  properties.setProperty('MAIL_BRIDGE_SECRET', secret);
  console.log('Copy this secret into Render as GOOGLE_MAIL_BRIDGE_SECRET: ' + secret);
}

function authorizeMailSender() {
  console.log('Daily email recipients remaining: ' + MailApp.getRemainingDailyQuota());
}

function doPost(event) {
  try {
    const payload = JSON.parse(event.postData.contents || '{}');
    const expectedSecret = PropertiesService.getScriptProperties().getProperty('MAIL_BRIDGE_SECRET');
    if (!expectedSecret || payload.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'unauthorized' });
    }

    const email = String(payload.to || '').trim();
    const verificationUrl = String(payload.verificationUrl || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ ok: false, error: 'invalid_recipient' });
    }
    if (!/^https:\/\/hedyah-site\.onrender\.com\/verify_email\/[A-Za-z0-9._-]+$/.test(verificationUrl)) {
      return jsonResponse({ ok: false, error: 'invalid_verification_url' });
    }
    if (MailApp.getRemainingDailyQuota() < 1) {
      return jsonResponse({ ok: false, error: 'daily_quota_exceeded' });
    }

    MailApp.sendEmail({
      to: email,
      subject: 'تأكيد البريد الإلكتروني - منصة هداية',
      body: 'لتأكيد بريدك الإلكتروني في منصة هداية، افتحي الرابط التالي: ' + verificationUrl,
      htmlBody: '<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.9"><h2>مرحبًا بك في هداية</h2><p>لإكمال إنشاء حسابك، اضغطي على الرابط أدناه لتأكيد بريدك الإلكتروني.</p><p><a href="' + verificationUrl + '" style="display:inline-block;background:#176b50;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none">تأكيد البريد الإلكتروني</a></p><p>إذا لم تطلبي إنشاء الحساب، تجاهلي هذه الرسالة.</p></div>',
      name: 'منصة هداية',
    });

    return jsonResponse({ ok: true });
  } catch (error) {
    console.error('Mail bridge failed:', error && error.message ? error.message : 'unknown error');
    return jsonResponse({ ok: false, error: 'send_failed' });
  }
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
