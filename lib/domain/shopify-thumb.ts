// Shopify CDN rendition of an image URL at a given width. Pure: the read model builds `thumbs` with it on the server and
// the listing derives them again in the browser (lib/ui/listing-wire.ts), so both must use this one function.

export const thumb = (url: string, width = 240): string => `${url}${url.includes('?') ? '&' : '?'}width=${width}`;
