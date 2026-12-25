interface Env {
  CONTENT: KVNamespace
  ASSETS: Fetcher
  STUDIO: DurableObjectNamespace<import('./store').Studio>
  SETUP_CODE?: string
}
