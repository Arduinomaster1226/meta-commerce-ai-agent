/**
 * Pure-JS PKZIP (Store mode) archive builder + Pre-Configured WordPress Plugin ZIP exporter.
 * Works offline in browsers, PWAs, and Capacitor Android WebViews without external libraries.
 */
(function (global) {
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function u16(v) {
    return [v & 0xff, (v >>> 8) & 0xff];
  }

  function u32(v) {
    return [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];
  }

  function buildZipBlob(entries) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = encoder.encode(entry.name);
      const dataBytes = typeof entry.content === "string" ? encoder.encode(entry.content) : entry.content;
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 bytes + filename)
      const lfh = new Uint8Array([
        0x50, 0x4b, 0x03, 0x04, // signature
        20, 0,                  // version needed (2.0)
        0x00, 0x08,             // UTF-8 flag (bit 11)
        0, 0,                   // compression: 0 (store)
        0, 0, 0x21, 0x54,       // fixed DOS time/date
        ...u32(crc),
        ...u32(size),
        ...u32(size),
        ...u16(nameBytes.length),
        0, 0,                   // extra len
      ]);

      localParts.push(lfh, nameBytes, dataBytes);

      // Central Directory Header (46 bytes + filename)
      const cdh = new Uint8Array([
        0x50, 0x4b, 0x01, 0x02, // signature
        20, 3,                  // version made by (UNIX)
        20, 0,                  // version needed
        0x00, 0x08,             // UTF-8 flag
        0, 0,                   // store
        0, 0, 0x21, 0x54,       // time/date
        ...u32(crc),
        ...u32(size),
        ...u32(size),
        ...u16(nameBytes.length),
        0, 0,                   // extra len
        0, 0,                   // comment len
        0, 0,                   // disk number
        0, 0,                   // internal attrs
        0, 0, 0xa4, 0x81,       // external attrs (0100644)
        ...u32(offset),
      ]);

      centralParts.push(cdh, nameBytes);
      offset += lfh.length + nameBytes.length + dataBytes.length;
    }

    let centralSize = 0;
    for (const part of centralParts) centralSize += part.length;

    const eocd = new Uint8Array([
      0x50, 0x4b, 0x05, 0x06,
      0, 0, 0, 0,
      ...u16(entries.length),
      ...u16(entries.length),
      ...u32(centralSize),
      ...u32(offset),
      0, 0,
    ]);

    return new Blob([...localParts, ...centralParts, eocd], { type: "application/zip" });
  }

  function encodeUtf8Base64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function generatePreconfiguredPluginZip(prefilledConfig) {
    const tpl = global.META_AI_PLUGIN_TEMPLATE;
    if (!tpl || !tpl.php) {
      throw new Error("Plugin template bundle not loaded.");
    }
    const jsonStr = JSON.stringify(prefilledConfig);
    const b64 = encodeUtf8Base64(jsonStr);
    const phpCode = tpl.php.replace("__META_AI_PREFILLED_CONFIG_B64__", b64);

    return buildZipBlob([
      { name: "meta-ai-marketing-connector/meta-ai-marketing-connector.php", content: phpCode },
      { name: "meta-ai-marketing-connector/readme.txt", content: tpl.readme || "=== Meta AI Marketing & Sales Connector ===" },
    ]);
  }

  async function saveOrDownloadZip(blob, filename) {
    const cap = global.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.Filesystem && cap.Plugins.Share) {
      const buffer = await blob.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let bin = "";
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      const base64Data = btoa(bin);
      const res = await cap.Plugins.Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: "CACHE",
      });
      await cap.Plugins.Share.share({
        title: "WordPress Plugin ZIP",
        text: "Upload this pre-configured ZIP in WordPress -> Plugins -> Add New -> Upload Plugin",
        url: res.uri,
        dialogTitle: "Save or Share WooCommerce Plugin ZIP",
      });
      return "capacitor-share";
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);
    return "browser-download";
  }

  global.MetaAIPluginZip = {
    buildZipBlob,
    generatePreconfiguredPluginZip,
    saveOrDownloadZip,
  };
})(window);
