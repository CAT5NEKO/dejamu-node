export function toArrayBuffer(
  stream: ReadableStream<Uint8Array>,
): Promise<ArrayBuffer> {
  return new Response(stream).arrayBuffer();
}

export function toText(stream: ReadableStream<Uint8Array>): Promise<string> {
  return new Response(stream).text();
}
