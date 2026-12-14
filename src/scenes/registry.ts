import type { LessonScenes, SceneDef } from "./types";
import { tcpState } from "./net/tcp-state";
import { tcpUdp } from "./net/tcp-udp";
import { tcpAbnormal } from "./net/tcp-abnormal";
import { connectionIllusion } from "./net/connection-illusion";
import { tcpFailure } from "./net/tcp-failure";
import { tcpIo } from "./net/tcp-io";
import { routerDns } from "./net/router-dns";
import { ipv4 } from "./net/ipv4";
import { packet } from "./net/packet";
import { ipDeep } from "./net/ip-deep";
import { routerDhcp } from "./net/router-dhcp";
import { arp } from "./net/arp";
import { basics } from "./net/basics";
import { internetSwitch } from "./net/internet-switch";
import { l2 } from "./net/l2";
import { lanWan } from "./net/lan-wan";
import { urlDns } from "./net/url-dns";
import { dnsCache } from "./net/dns-cache";
import { httpRest } from "./net/http-rest";
import { webMonolith } from "./net/web-monolith";
import { webSecurity } from "./net/web-security";
import { monolithScaling } from "./net/monolith-scaling";
import { inlineOutofpath } from "./net/inline-outofpath";
import { proxy } from "./net/proxy";
import { natLb } from "./net/nat-lb";
import { symmetricNat } from "./net/symmetric-nat";
import { awsVpc } from "./net/aws-vpc";
import { gslb } from "./net/gslb";
import { vpn } from "./net/vpn";
import { securitySolutions } from "./net/security-solutions";
import { overview } from "./biblio/overview";
import { auth } from "./biblio/auth";
import { videoIngest } from "./biblio/video-ingest";
import { searchRag } from "./biblio/search-rag";
import { feedbackLoop } from "./biblio/feedback-loop";
import { pipelineRecovery } from "./biblio/pipeline-recovery";

const registry: Record<string, LessonScenes> = {
  "net/tcp-state": tcpState,
  "net/tcp-udp": tcpUdp,
  "net/tcp-abnormal": tcpAbnormal,
  "net/connection-illusion": connectionIllusion,
  "net/tcp-failure": tcpFailure,
  "net/tcp-io": tcpIo,
  "net/router-dns": routerDns,
  "net/ipv4": ipv4,
  "net/packet": packet,
  "net/ip-deep": ipDeep,
  "net/router-dhcp": routerDhcp,
  "net/arp": arp,
  "net/basics": basics,
  "net/internet-switch": internetSwitch,
  "net/l2": l2,
  "net/lan-wan": lanWan,
  "net/url-dns": urlDns,
  "net/dns-cache": dnsCache,
  "net/http-rest": httpRest,
  "net/web-monolith": webMonolith,
  "net/web-security": webSecurity,
  "net/monolith-scaling": monolithScaling,
  "net/inline-outofpath": inlineOutofpath,
  "net/proxy": proxy,
  "net/nat-lb": natLb,
  "net/symmetric-nat": symmetricNat,
  "net/aws-vpc": awsVpc,
  "net/gslb": gslb,
  "net/vpn": vpn,
  "net/security-solutions": securitySolutions,
  "biblio/overview": overview,
  "biblio/auth": auth,
  "biblio/video-ingest": videoIngest,
  "biblio/search-rag": searchRag,
  "biblio/feedback-loop": feedbackLoop,
  "biblio/pipeline-recovery": pipelineRecovery,
};

export function scenesFor(track: string, slug: string): LessonScenes | undefined {
  return registry[`${track}/${slug}`];
}

export function sceneFor(track: string, slug: string, key: string): SceneDef | undefined {
  const s = scenesFor(track, slug);
  if (!s) return undefined;
  return s.sections[key] ?? s.fallback;
}

export function allScenes() {
  return registry;
}
