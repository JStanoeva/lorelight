import { isSafeLink } from "../../../shared/utils/isSafeLink.ts";
import { countCharacters, LINK_MAX } from "../../../shared/utils/validators.ts";

// The browser would take "example.com:" for the protocol of "example.com:8080"
const HOST_WITH_PORT = /^[^\s/?#:@]+\.[^\s/?#:@]+:\d+(?:[/?#]|$)/;

function hasProtocol(address: string) {
  return (URL.canParse(address) || /^[a-z][a-z\d+.-]*:/i.test(address)) && !HOST_WITH_PORT.test(address);
}

// Typed without a protocol, "example.com" gets its https:// from the editor. Everything that has one
// has to be a safe address.
export function isAllowedAddress(address: string) {
  if (hasProtocol(address)) {
    return isSafeLink(address) && !/^mailto:[^@]*$/i.test(address);
  }

  return /^[^/\\#?\s]\S*\.\S/.test(address);
}

// Whether the editor makes a link of a typed or pasted address
export function canBecomeLink(address: string) {
  return isAllowedAddress(address) && countCharacters(address) <= LINK_MAX;
}

// The complete address of what somebody typed: "example.com", "mira@example.com". Null when it can't
// become a link.
export function toFullAddress(text: string) {
  const address = text.trim();
  if (!isAllowedAddress(address)) return null;
  if (hasProtocol(address)) return address;

  const fullAddress = /^[^\s@/]+@[^\s@/]+$/.test(address) ? `mailto:${address}` : `https://${address}`;
  return isSafeLink(fullAddress) ? fullAddress : null;
}
