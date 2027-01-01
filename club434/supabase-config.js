(function initScorebookSupabase(global) {
  if(!(location.origin==="https://www.oakmontlions.com"&&location.pathname.startsWith("/")))throw Error("Invalid production host");
  const environment="prod";
  const SUPABASE_URL="https://oxtikmowvunvicgvvdqa.supabase.co", SUPABASE_PUBLISHABLE_KEY="sb_publishable_LGv3_bhJ1K2xpGQmP8Wktw_-etjR4O1";
  const selectedConfig=Object.freeze({url:SUPABASE_URL,label:"prod",publishableKey:SUPABASE_PUBLISHABLE_KEY});
  const SUPABASE_CONFIGS=Object.freeze({prod:selectedConfig});
  let client=null;

  function configured() {
    return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
  }

  function available() {
    return Boolean(global.supabase?.createClient);
  }

  function getClient() {
    if (!configured()) return null;
    if (!available()) {
      console.warn("Supabase client library is not available.");
      return null;
    }
    if (!client) {
      client = global.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
           persistSession:true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        },
        global: {
          fetch(input,init){
            const url=new URL(typeof input==="string"?input:input.url||input);
            if(url.origin!==SUPABASE_URL)throw Error("Unexpected backend");
            return fetch(input,{...init,redirect:"error"});
          },
          headers: {
            "x-application-name": "oakmont-lions-scorebook"
          }
        }
      });
    }
    return client;
  }

  global.ScorebookSupabase = {
    environment,
    label: selectedConfig.label,
    url: SUPABASE_URL,
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
    configs: SUPABASE_CONFIGS,
    configured,
    available,
    getClient
  };
})(window);
