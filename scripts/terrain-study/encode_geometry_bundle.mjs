import assert from 'node:assert/strict';

export function encode({ header, chunks, bytes }) {
  const json = Buffer.from(JSON.stringify(header), 'utf8');
  const headStart = Buffer.alloc(8);
  headStart.write('MLAB', 0, 'ascii'); headStart.writeUInt32LE(json.length, 4);
  const pad = Buffer.alloc((4 - ((8 + json.length) % 4)) % 4);
  const data = Buffer.concat(chunks.map(chunk => Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength)));
  assert.equal(data.length, bytes, 'bundle data length disagrees with the header');
  return Buffer.concat([headStart, json, pad, data]);
}
