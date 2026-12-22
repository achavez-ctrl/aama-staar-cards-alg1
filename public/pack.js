// Concatenated WebP packs. Each slide image is a byte range [offset, length].

export function sliceRange(buffer, range) {
  if (!buffer || !Array.isArray(range) || range.length !== 2) {
    throw new Error("Invalid pack range");
  }
  const offset = Number(range[0]);
  const length = Number(range[1]);
  if (!Number.isInteger(offset) || !Number.isInteger(length) || offset < 0 || length <= 0) {
    throw new Error("Invalid pack range");
  }
  if (offset + length > buffer.byteLength) {
    throw new Error("Pack range exceeds file");
  }
  return buffer.slice(offset, offset + length);
}

export function isWebp(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return (
    view.length >= 12 &&
    view[0] === 0x52 &&
    view[1] === 0x49 &&
    view[2] === 0x46 &&
    view[3] === 0x46 &&
    view[8] === 0x57 &&
    view[9] === 0x45 &&
    view[10] === 0x42 &&
    view[11] === 0x50
  );
}

export function rangeKey(range) {
  return `${range[0]}:${range[1]}`;
}
