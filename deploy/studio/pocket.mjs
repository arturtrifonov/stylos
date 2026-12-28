import * as oidc from "openid-client";
import { ownerAccess } from "./auth.mjs";

export async function connect(env) {
  const { STUDIO_ORIGIN: origin, OIDC_ISSUER: issuer, OIDC_CLIENT_ID: id,
    OIDC_CLIENT_SECRET: secret, STUDIO_SUBJECT: subject } = env;
  if (!id || !secret || !subject || !issuer?.startsWith("https://")) throw new Error("Missing Pocket ID settings.");
  const config = await oidc.discovery(new URL(issuer), id, secret, undefined, { timeout: 8 });
  config.timeout = 8;
  oidc.enableNonRepudiationChecks(config);
  const provider = {
    async start() {
      const verifier = oidc.randomPKCECodeVerifier();
      const state = oidc.randomState(), nonce = oidc.randomNonce();
      const url = oidc.buildAuthorizationUrl(config, {
        redirect_uri: origin + "/app/auth/callback", scope: "openid", state, nonce,
        code_challenge_method: "S256", code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      });
      return { url: url.href, state, nonce, verifier };
    },
    async finish(url, flow) {
      const result = await oidc.authorizationCodeGrant(config, url, {
        pkceCodeVerifier: flow.verifier, expectedState: flow.state, expectedNonce: flow.nonce, idTokenExpected: true,
      });
      return result.claims()?.sub;
    },
  };
  return ownerAccess({ origin, subject, provider });
}
