export const providerNames = {openai:"OpenAI", anthropic:"Claude", gemini:"Gemini"} as const;
export type Provider = keyof typeof providerNames;
export const providerDefaults: Record<Provider,string> = {
  openai: "gpt-4.1-mini", anthropic: "claude-sonnet-4-6", gemini: "gemini-3.5-flash-lite"
};
export type CloudConfig = {
  roles: Provider[];
  models: Record<Provider,string>;
  keys: Record<Provider,string>;
};
export const initialCloud: CloudConfig = {
  roles: ["openai", "anthropic", "gemini", "gemini", "openai"],
  models: {...providerDefaults},
  keys: {openai:"",anthropic:"",gemini:""}
};
