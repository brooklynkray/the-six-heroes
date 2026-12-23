/**
 * Where friends find each other. The key is meant to be public: it only opens
 * live message channels, and the game stores nothing there. Once two players
 * have met, their games talk to each other directly.
 */
export const REALTIME = { url: 'wss://qnuhbyeaptvkfywvfyww.supabase.co/realtime/v1', key: 'sb_publishable_iLQaMuLin83TRF0iWHyCBA_U2GzfGfj' };

/** Tells a browser its own address on the internet, so a friend can reach it. No game data goes through these. */
export const ICE: RTCIceServer[] = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
