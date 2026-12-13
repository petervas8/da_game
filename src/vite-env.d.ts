/// <reference types="vite/client" />

declare module 'virtual:asset-index' {
  /** Every file under public/assets, relative to that folder, with forward slashes. */
  const files: string[];
  export default files;
}
