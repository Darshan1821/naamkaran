// Fresh emulator data for the tutorials (prints the user's tokens as JSON): wipe everything, create one Google user (Isha Desai) with no family yet.
const P = 'naam-karan-c4dc8';
await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' });
await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${P}/accounts`, { method: 'DELETE' });
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const r = await (await fetch(`${AUTH}/accounts:signInWithIdp?key=fake`, { method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ postBody: `id_token=${encodeURIComponent(JSON.stringify({ sub: 'g-isha', email: 'isha.desai@gmail.com', email_verified: true, name: 'Isha Desai' }))}&providerId=google.com`, requestUri: 'http://localhost', returnSecureToken: true, returnIdpCredential: true }) })).json();
console.log(JSON.stringify({ uid: r.localId, refreshToken: r.refreshToken, idToken: r.idToken }));
