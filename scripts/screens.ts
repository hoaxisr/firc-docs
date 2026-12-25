import { chromium, type Locator, type Page, type Route } from "npm:playwright@1.60.0";

const BASE = Deno.env.get("FIRC_UI") ?? "http://localhost:5173/";
const MOCK = Deno.env.get("FIRC_MOCK") ?? "http://localhost:6969/";
const OUT = new URL("../static/img/ui/", import.meta.url).pathname;
await Deno.mkdir(OUT, { recursive: true });

type Opts = { backup?: boolean; hy2?: boolean; autolist?: boolean; strategies?: boolean; memory?: boolean };

const HY2_KEY = "0000000f:A";
const HY2_NAME = "Hysteria2-Example";
const HY2_LINK =
  "hysteria2://PASSWORD@hy2.example.com:443,20000-30000?sni=hy2.example.com&obfs=salamander&obfs-password=SECRET&hop=10-30#" +
  HY2_NAME;

const OWN_NAMES: Record<string, string> = { "strategy-1": "md5-midsld", "discord-split": "from-forum" };

const PASTE = [
  "--filter-tcp=443 --hostlist=user.list --lua-desync=fake:blob=fake_default_tls:tcp_md5 --lua-desync=multisplit:pos=1,midsld",
  "--lua-desync=fake:blob=fake_default_tls:tcp_ts=-1000 --lua-desync=multisplit:pos=2",
  "--lua-desync=multidisorder:pos=1",
  "--lua-desync=fake:blob=fake_default_tls --lua-desync=multisplit:pos=1",
].join("\n--new\n");

const MEMORY: Record<string, any>[] = [
  { key: "youtube.com", proto: "tcp", strategy: "golden:7", wins: 14, losses: 1, ago: 3600 },
  { key: "youtube.com", proto: "quic", strategy: "quic:25", wins: 31, losses: 0, ago: 1800 },
  { key: "instagram.com", proto: "tcp", strategy: "silver:17", wins: 9, losses: 0, ago: 600 },
  { key: "instagram.com", proto: "quic", strategy: "none", wins: 0, losses: 25, ago: 540, closed: true },
  { key: "news.example.com", proto: "tcp", strategy: "none", wins: 0, losses: 12, ago: 40, via: "fallback", learning: true },
  { key: "video.example.net", proto: "tcp", strategy: "none", wins: 0, losses: 64, ago: 300, via: "fallback" },
  { key: "example.org", proto: "tcp", strategy: "none", wins: 3, losses: 0, ago: 7200 },
];

const AUTOLIST_NAMES: [string, string][] = [
  ["93.243.107.34.bc.googleusercontent.com", "host-93.example.net"],
  ["chat.openai.com", "chat.example.com"],
  ["rutracker.org", "video.example.com"],
  ["linkedin.com", "social.example.net"],
  ["some-vps.de", "files.example.org"],
  ["medium.com", "blog.example.com"],
  ["instagram.com", "photos.example.net"],
  ["172.64.150.28", "203.0.113.28"],
  ["34.107.243.93", "198.51.100.93"],
  ["2606:4700::6810:84e5", "2001:db8::84e5"],
  ["149.154.167.51", "203.0.113.51"],
  ["91.108.56.130", "198.51.100.130"],
  ["g1g1g1g1", "c4a7e1f0"],
  ['"state":"checking"', '"state":"candidate"'],
];

async function patch(route: Route, opts: Opts) {
  const res = await route.fetch();
  const type = res.headers()["content-type"] ?? "";
  if (!type.includes("json")) return route.fulfill({ response: res });
  let text = await res.text();
  text = text.replaceAll("Reborn VPN", "Reserve");
  const url = route.request().url();
  if (opts.autolist && url.includes("/api/v1/system/autolist")) {
    for (const [from, to] of AUTOLIST_NAMES) text = text.replaceAll(from, to);
  }
  const body = JSON.parse(text);
  const groups = (list: any[]) =>
    list.filter((g) => g.name !== "Example Group").map((g) => {
      const out = { ...g };
      if (out.name === "ChatGPT" && out.resolver) {
        const now = Math.floor(Date.now() / 1000);
        out.resolver = {
          ...out.resolver,
          health: { window: 600, total: 37, fallbacks: 4, last: now - 90, reason: "fallback_timeout", resting: false, since: 0 },
        };
      }
      if (out.liveReason === "tunnel-down") {
        out.live = true;
        delete out.liveReason;
      }
      if (opts.backup && Array.isArray(out.interface) && out.interface.length > 1) {
        const now = Math.floor(Date.now() / 1000);
        out.active = out.interface[1];
        out.interfaces = out.interface.map((name: string, i: number) => ({
          name,
          state: i === 0 ? "dead" : "alive",
          since: now - 420,
          error: i === 0 ? "no node answers" : "",
        }));
      }
      return out;
    });
  if (url.includes("/api/v1/groups") && Array.isArray(body.groups)) body.groups = groups(body.groups);
  if (opts.hy2 && url.endsWith("/api/v1/tunnels") && Array.isArray(body.tunnels)) {
    const main = body.tunnels.find((tn: any) => tn.id === "main");
    if (main) main.sources.splice(1, 0, { id: "0000000f", kind: "link", link: HY2_LINK });
  }
  if (opts.hy2 && url.endsWith("/api/v1/tunnels/preview") && Array.isArray(body.nodes)) {
    for (const row of body.nodes) if (row.key === HY2_KEY) row.name = HY2_NAME;
  }
  if (opts.hy2 && url.endsWith("/api/v1/tunnels/probe") && Array.isArray(body.nodes)) {
    body.nodes.splice(1, 0, { key: HY2_KEY, ok: true, why: "", handshakeMs: 52, firstByteMs: 87 });
  }
  if (url.endsWith("/api/v1/tunnels/state")) {
    body.tunnels = body.tunnels.map((tn: any) => ({
      ...tn,
      status: "up",
      backoffS: 0,
      groups: tn.device === "tunvless0" ? ["ChatGPT", "YouTube"] : tn.groups,
      active: tn.nodes.length ? [tn.nodes[0].name] : [],
      nodes: tn.nodes.map((n: any, k: number) => ({
        ...n,
        state: n.state === "excluded" ? n.state : k === 0 ? "active" : "reserve",
      })),
      rxBps: 1_250_000,
      txBps: 180_000,
    }));
    if (opts.hy2) {
      const main = body.tunnels.find((tn: any) => tn.id === "main");
      main?.nodes.splice(1, 0, { key: HY2_KEY, name: HY2_NAME, source: "link", state: "reserve", since: 0 });
    }
  }
  if (opts.strategies && url.endsWith("/api/v1/strategies") && Array.isArray(body.strategies)) {
    body.strategies = body.strategies.filter((r: any) => r.kind !== "user" || OWN_NAMES[r.name]).map((r: any) =>
      r.kind === "user"
        ? { ...r, id: `user:${OWN_NAMES[r.name]}`, name: OWN_NAMES[r.name], groups: undefined, stats: r.name === "strategy-1"
          ? { tried: 14, won: 12, names: ["youtube.com", "googlevideo.com", "instagram.com"] }
          : { tried: 1, won: 1, names: ["discord.com"] } }
        : r
    );
  }
  if (opts.strategies && url.includes("/api/v1/groups") && Array.isArray(body.groups)) {
    const pins: Record<string, any> = { "youtube.com": { tcp: "user:md5-midsld", quic: "quic:2" }, "instagram.com": { tcp: "golden:3" } };
    body.groups = body.groups.filter((g: any) => g.name === "DPI").map((g: any) => ({
      ...g,
      name: "Desync",
      rules: g.rules?.filter((r: any) => r.type === "namespace" && r.rule !== "rutracker.org" || r.rule === "discord.com")
        .map(({ strategyError: _, strategy: __, ...r }: any) => pins[r.rule] ? { ...r, strategy: pins[r.rule] } : r),
    }));
  }
  if (opts.memory && url.endsWith("/api/v1/tunnels/state")) {
    const dpi = body.tunnels.find((tn: any) => tn.id === "dpi");
    if (dpi) Object.assign(dpi, { fallback: { target: "main", up: true }, desyncKeys: MEMORY.length });
  }
  if (opts.memory && url.endsWith("/api/v1/tunnels/dpi/desync")) {
    const now = Math.floor(Date.now() / 1000);
    body.keys = MEMORY.map(({ ago, ...row }) => ({ closed: false, via: "desync", learning: false, retryAt: 0, ...row, at: now - ago }));
    body.groups = [];
  }
  if (opts.strategies && url.endsWith("/api/v1/strategy-files") && Array.isArray(body.files)) {
    body.files = body.files.filter((f: any) => f.name === "my_hello.bin").map((f: any) => ({ ...f, usedBy: [] }));
  }
  return route.fulfill({ response: res, json: body });
}

const browser = await chromium.launch();

async function session(opts: Opts = {}): Promise<Page> {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
  });
  await ctx.addInitScript(() => localStorage.setItem("locale", JSON.stringify({ value: "ru" })));
  await ctx.route("**/api/v1/**", (r) => patch(r, opts));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  await page.goto(BASE, { waitUntil: "networkidle" });
  const inputs = page.locator("input");
  await inputs.nth(0).fill("root");
  await inputs.nth(1).fill("keenetic");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Добавить группу" }).waitFor();
  await page.waitForTimeout(1500);
  return page;
}

const settle = (page: Page, ms = 600) => page.waitForTimeout(ms);

async function shot(page: Page, name: string, clip?: { x: number; y: number; width: number; height: number }) {
  await page.mouse.move(0, 0);
  await settle(page, 300);
  await page.screenshot({ path: OUT + name, clip });
  console.log("wrote", name);
}

async function element(target: Locator, name: string, pad = 0) {
  const page = target.page();
  await page.mouse.move(0, 0);
  await settle(page, 300);
  const box = await target.boundingBox();
  if (!box) throw new Error(`no box for ${name}`);
  await page.screenshot({
    path: OUT + name,
    clip: { x: 0, y: Math.max(0, box.y - pad), width: 1280, height: box.height + 2 * pad },
  });
  console.log("wrote", name);
}

async function tab(page: Page, name: string) {
  await page.getByText(name, { exact: true }).first().click();
  await settle(page, 800);
}

const group = (page: Page, name: string) =>
  page.locator(".group-wrapper").filter({ has: page.getByText(name, { exact: true }) }).first();

{
  const page = await session();
  await shot(page, "groups.png", { x: 0, y: 60, width: 1280, height: 530 });

  await page.getByRole("button", { name: "Развернуть все" }).click();
  await settle(page);
  await element(group(page, "ChatGPT"), "group-rules.png", 12);

  const tg = group(page, "Telegram");
  await tg.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 150));
  await settle(page);
  await element(tg, "group-subnets.png", 12);

  await tg.getByRole("button", { name: /UDP · 596/ }).click();
  await settle(page);
  const pop = await tg.boundingBox();
  await shot(page, "rule-ports.png", { x: 0, y: pop!.y - 12, width: 1280, height: pop!.height + 190 });
  await page.keyboard.press("Escape");
  await settle(page);

  await tg.locator('button[aria-label="Select"]').nth(1).click();
  await settle(page);
  const box = await tg.boundingBox();
  await shot(page, "rule-types.png", { x: 0, y: box!.y - 12, width: 1280, height: Math.min(800 - (box!.y - 12), 330) });
  await page.keyboard.press("Escape");
  await settle(page);

  const ads = group(page, "Ads");
  await ads.scrollIntoViewIfNeeded();
  await ads.locator(".block-answer").first().click();
  await settle(page);
  const ab = (await ads.boundingBox())!;
  const ed = (await page.locator(".block-answer-editor").boundingBox())!;
  await shot(page, "block-answer.png", { x: 0, y: ab.y - 12, width: 1280, height: ed.y + ed.height - ab.y + 24 });
  await page.keyboard.press("Escape");
  await settle(page);

  await page.evaluate(() => window.scrollTo(0, 0));
  await settle(page);
  await page.getByRole("button", { name: "Свернуть все" }).click();
  await settle(page);

  await page.getByRole("button", { name: "Выбрать группу ChatGPT" }).click();
  await page.getByRole("button", { name: "Выбрать группу YouTube" }).click();
  await settle(page);
  await element(page.locator(".bulk-bar"), "bulk-bar.png", 12);
  await page.getByRole("button", { name: "Снять", exact: true }).click();
  await settle(page);

  await group(page, "ChatGPT").locator('button[aria-label="Select"]').first().click();
  await settle(page);
  await page.setViewportSize({ width: 1280, height: 1100 });
  await settle(page);
  await shot(page, "iface-list.png", { x: 0, y: 300, width: 1280, height: 520 });
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1280, height: 800 });
  await settle(page);

  await group(page, "ChatGPT").getByRole("button", { name: "Настройки группы" }).click();
  await settle(page);
  await page.getByRole("button", { name: "DNS", exact: true }).click();
  await settle(page);
  await shot(page, "group-dns.png", { x: 0, y: 140, width: 1280, height: 520 });
  await page.keyboard.press("Escape");
  await settle(page);
  await page.setViewportSize({ width: 1280, height: 1100 });
  await settle(page);
  const sd = page.locator("[role=dialog]").last();
  for (const u of ["https://lists.example.invalid/ads.srs", "https://lists.example.invalid/trackers.txt"]) {
    await sd.locator("#gd-url").fill(u);
    await sd.getByRole("button", { name: "Добавить список" }).click();
    await settle(page);
  }
  await element(sd, "group-settings.png", 16);
  await page.keyboard.press("Escape");
  await settle(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await settle(page);

  await group(page, "YouTube").getByRole("button", { name: /^\d+ устройств/ }).click();
  await settle(page, 1000);
  await element(page.locator("[role=dialog]").last(), "devices.png", 0);
  await page.getByText("Вручную", { exact: false }).last().click();
  await settle(page);
  await page.locator("#devices-allow").fill("192.168.1.0/28");
  await page.locator("#devices-deny").fill("192.168.1.9");
  await settle(page);
  const dialog = page.locator("[role=dialog]").last();
  await dialog.locator("#devices-deny").scrollIntoViewIfNeeded();
  await settle(page);
  await element(dialog, "devices-manual.png", 0);
  await page.getByRole("button", { name: "Отмена" }).last().click();
  await settle(page);

  await page.setViewportSize({ width: 1280, height: 1500 });
  await page.getByRole("button", { name: "Добавить группу" }).click();
  await settle(page);
  const nd = page.locator("[role=dialog]").last();
  await nd.locator("#gd-name").fill("Реклама");
  for (const u of ["https://lists.example.invalid/ads.srs", "https://lists.example.invalid/trackers.txt"]) {
    await nd.locator("#gd-url").fill(u);
    await nd.getByRole("button", { name: "Добавить список" }).click();
    await settle(page);
  }
  for (let i = 0; i < 12; i++) {
    await nd.getByRole("button", { name: "Предпросмотр" }).first().click();
    await settle(page, 1200);
    const text = await nd.innerText();
    if (!text.includes("answered 404") && !text.includes("нет ничего")) break;
  }
  await nd.getByText("Строки, не являющиеся правилами", { exact: false }).scrollIntoViewIfNeeded().catch(() => {});
  await element(nd, "list-dialog.png", 16);
  await page.keyboard.press("Escape");
  await settle(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await settle(page);

  await page.getByRole("button", { name: "Добавить группу" }).click();
  await settle(page);
  const cd = page.locator("[role=dialog]").last();
  await cd.locator("#gd-url").fill("youtube");
  await page.getByText("sagernet", { exact: true }).first().waitFor({ timeout: 10000 });
  await settle(page, 800);
  const cdb = (await cd.boundingBox())!;
  const sw = (await cd.getByText("Списки по URL", { exact: true }).first().boundingBox())!;
  const lb = (await page.getByText("youtube@cn", { exact: true }).first().boundingBox())!;
  await shot(page, "list-catalog.png", { x: cdb.x, y: sw.y - 20, width: cdb.width, height: lb.y + lb.height - sw.y + 36 });
  await page.keyboard.press("Escape");
  await settle(page);
  await page.keyboard.press("Escape");
  await settle(page);

  await tab(page, "Журнал");
  await shot(page, "journal.png");

  await page.getByRole("tab", { name: /Статистика запросов/ }).click();
  await settle(page, 1500);
  await shot(page, "journal-stats.png", { x: 0, y: 60, width: 1280, height: 520 });

  await page.getByRole("tab", { name: /Захват/ }).click();
  await settle(page);
  await page.getByRole("button", { name: /^(Начать захват|Начать заново)$/ }).first().click({ timeout: 5000 }).catch(() => {});
  await page.getByText("Пока утечек нет", { exact: false }).waitFor({ state: "detached", timeout: 30000 });
  await settle(page, 7000);
  await shot(page, "capture.png", { x: 0, y: 60, width: 1280, height: 440 });
  await page.getByRole("button", { name: "Остановить" }).click().catch(() => {});
  await settle(page);

  await tab(page, "Настройки");
  await page.mouse.move(0, 0);
  const dnsTop = (await page.getByText("DNS-прокси", { exact: true }).first().boundingBox())!.y;
  const nfTop = (await page.getByText("Netfilter", { exact: true }).first().boundingBox())!.y;
  await page.screenshot({ path: OUT + "settings.png", fullPage: true, clip: { x: 0, y: dnsTop - 24, width: 1280, height: nfTop - dnsTop + 8 } });
  console.log("wrote settings.png");
  const rows = page.locator("text=TTL ответов вне правил").locator("xpath=ancestor::*[.//input][1]");
  await rows.locator("input").first().fill("120");
  const pool = page.locator("text=Потолок TTL").locator("xpath=ancestor::*[.//input][1]");
  await pool.locator("input").first().fill("600");
  await settle(page);
  await page.getByRole("button", { name: "Сохранить" }).first().click();
  await settle(page, 800);
  await element(page.locator("[role=dialog]").last(), "settings-save.png", 16);
  await page.getByRole("button", { name: "Отмена" }).last().click();
  await settle(page);
  await page.getByRole("button", { name: "Сброс" }).first().click().catch(() => {});
  await settle(page);

  await page.getByRole("button", { name: /^Обновления:/ }).click();
  await settle(page, 1200);
  const popover = page.locator(".update-popover");
  const pb = await popover.boundingBox();
  await shot(page, "update-popover.png", { x: pb!.x - 16, y: pb!.y - 8, width: pb!.width + 32, height: pb!.height + 16 });
  await page.keyboard.press("Escape");
  await settle(page);

  await page.getByRole("button", { name: "Сведения о приложении" }).click();
  await settle(page);
  await element(page.locator("[role=dialog]").last(), "about.png", 16);
  await page.context().close();
}

{
  const page = await session();
  await page.setViewportSize({ width: 1280, height: 1400 });
  const g = group(page, "Home names");
  await g.locator("[data-collapsible-trigger]").first().click();
  await settle(page, 1500);
  await g.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 60));
  await settle(page);
  const gb = (await g.boundingBox())!;
  await shot(page, "hosts-group.png", { x: 0, y: gb.y - 12, width: 1280, height: 346 });
  await page.context().close();
}

{
  const page = await session({ backup: true });
  const row = (await group(page, "ChatGPT").boundingBox())!;
  await page.locator(".iface-amber").first().hover();
  await settle(page, 800);
  await page.screenshot({ path: OUT + "iface-backup.png", clip: { x: 0, y: row.y - 60, width: 1280, height: row.height + 72 } });
  console.log("wrote iface-backup.png");
  await page.context().close();
}

{
  const page = await session();
  await tab(page, "Туннели");
  await settle(page, 1500);
  const cards = page.locator(".card[data-tunnel]");
  const top = (await cards.first().boundingBox())!;
  const bottom = (await cards.last().boundingBox())!;
  await shot(page, "tunnels.png", { x: 0, y: top.y - 12, width: 1280, height: bottom.y + bottom.height - top.y + 24 });
  await cards.first().getByRole("button", { name: "Развернуть", exact: true }).click();
  await settle(page);
  await page.getByRole("button", { name: "Проверить все узлы сейчас" }).click();
  await settle(page, 2500);
  await page.mouse.move(0, 0);
  await settle(page, 400);
  const card = page.locator(".card[data-tunnel]").first();
  const cb = await card.boundingBox();
  const nodesTitle = await page.getByText("Отказоустойчивость", { exact: true }).boundingBox();
  await page.setViewportSize({ width: 1280, height: Math.ceil(cb!.y + cb!.height + 40) });
  await settle(page);
  await page.screenshot({ path: OUT + "tunnel-card.png", clip: { x: 0, y: cb!.y - 12, width: 1280, height: nodesTitle!.y - cb!.y + 4 } });
  console.log("wrote tunnel-card.png");
  await page.getByText("Дополнительно:").click();
  await page.mouse.move(0, 0);
  await settle(page);
  const cb2 = await card.boundingBox();
  await page.setViewportSize({ width: 1280, height: Math.ceil(cb2!.y + cb2!.height + 40) });
  await settle(page);
  const ft = await page.getByText("Отказоустойчивость", { exact: true }).boundingBox();
  const ib = (await page.getByText("Входящие порты", { exact: true }).first().boundingBox())!;
  await page.screenshot({ path: OUT + "tunnel-settings.png", clip: { x: 0, y: ft!.y - 16, width: 1280, height: ib.y - ft!.y + 4 } });
  console.log("wrote tunnel-settings.png");
  await page.setViewportSize({ width: 1280, height: 800 });
  await settle(page);

  const inb = page.locator("section.sec").filter({ hasText: "Входящие порты" }).first();
  await inb.scrollIntoViewIfNeeded();
  await element(inb, "tunnel-inbounds.png", 12);
  await page.evaluate(() => window.scrollTo(0, 0));
  await settle(page);

  await page.getByRole("button", { name: "Подписка", exact: true }).click();
  await settle(page);
  const sd = page.locator("[role=dialog]").last();
  await sd.locator("input").nth(0).fill("Мой провайдер");
  await sd.locator("input").nth(1).fill("https://sub.example.invalid/feed");
  await sd.getByRole("button", { name: /Заголовки запроса/ }).click();
  await settle(page);
  await element(sd, "tunnel-subscription.png", 16);
  await page.keyboard.press("Escape");
  await settle(page);
  await page.context().close();
}

{
  const page = await session();
  await tab(page, "Туннели");
  await settle(page, 1500);
  const card = page.locator('.card[data-tunnel="router"]');
  await card.getByRole("button", { name: "Развернуть", exact: true }).click();
  await settle(page);
  await card.getByRole("button", { name: "Скрыть узлы" }).click();
  await settle(page);
  await page.setViewportSize({ width: 1280, height: 1400 });
  await settle(page);
  const cb = (await card.boundingBox())!;
  const pol = (await card.locator("[data-router-policies]").boundingBox())!;
  await shot(page, "tunnel-opkgtun.png", { x: 0, y: cb.y - 12, width: 1280, height: pol.y + pol.height - cb.y + 24 });
  await page.context().close();
}

{
  const page = await session();
  await tab(page, "Туннели");
  await settle(page, 1500);
  const card = page.locator('.card[data-tunnel="main"]');
  await card.getByRole("button", { name: "Развернуть", exact: true }).click();
  await settle(page);
  await page.setViewportSize({ width: 1280, height: 2200 });
  const sec = card.locator("section.sec").filter({ hasText: "Выбор по скорости" }).last();
  await sec.getByLabel("Выбор по скорости").first().click();
  await page.getByText("Предпочитать быстрые узлы", { exact: true }).last().click();
  await settle(page);
  await sec.locator("input").first().fill("https://speed.example.net/100mb.bin");
  await settle(page);
  await sec.locator("input").first().blur();
  await element(sec, "tunnel-speed.png");
  await page.context().close();
}

{
  const page = await session({ hy2: true });
  await tab(page, "Туннели");
  await settle(page, 1500);
  const card = page.locator('.card[data-tunnel="main"]');
  await card.getByRole("button", { name: "Развернуть", exact: true }).click();
  await settle(page);
  await card.getByRole("button", { name: "Проверить все узлы сейчас" }).click();
  await settle(page, 2500);
  await card.getByRole("button", { name: "Показать адрес" }).nth(1).click();
  await page.setViewportSize({ width: 1280, height: 1600 });
  await settle(page);
  const src = (await card.getByText("Источники", { exact: true }).boundingBox())!;
  const ft = (await card.getByText("Отказоустойчивость", { exact: true }).boundingBox())!;
  await shot(page, "tunnel-hy2.png", { x: 0, y: src.y - 16, width: 1280, height: ft.y - src.y + 4 });
  await page.context().close();
}

{
  const page = await session({ autolist: true });
  const auth = await page.request.post(new URL("api/v1/auth", MOCK).toString(), {
    data: { login: "root", password: "keenetic" },
  });
  const { token } = await auth.json();
  const res = await page.request.put(new URL("api/v1/system/settings", MOCK).toString(), {
    headers: { "X-Firc-Token": token },
    data: { settings: { "app.autolist.enabled": true, "app.autolist.group": "c4a7e1f0" } },
  });
  if (!res.ok()) throw new Error(`autolist on: ${res.status()}`);
  await page.reload({ waitUntil: "networkidle" });
  await settle(page, 1500);

  await tab(page, "Журнал");
  await page.getByRole("tab", { name: /Не открываются/ }).click();
  await settle(page, 1500);
  await page.setViewportSize({ width: 1280, height: 1600 });
  await settle(page);
  const tabs = (await page.getByRole("tab", { name: /Не открываются/ }).boundingBox())!;
  const end = await page.evaluate(() => {
    const h = [...document.querySelectorAll("*")].find(
      (e) => e.children.length === 0 && e.textContent?.trim() === "Адреса мимо firc",
    );
    let el: Element | null | undefined = h;
    while (el && !el.nextElementSibling) el = el.parentElement;
    const r = el?.nextElementSibling?.getBoundingClientRect();
    return r ? r.bottom : 0;
  });
  await shot(page, "journal-unopened.png", { x: 0, y: tabs.y - 12, width: 1280, height: end - tabs.y + 24 });
  await page.setViewportSize({ width: 1280, height: 800 });

  await tab(page, "Настройки");
  await settle(page, 1000);
  await page.setViewportSize({ width: 1280, height: 1400 });
  const sec = page.locator('[data-section="autolist"]');
  await sec.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 140));
  await page.mouse.move(0, 0);
  await settle(page);
  const sb = (await sec.boundingBox())!;
  await shot(page, "settings-autolist.png", { x: 0, y: sb.y - 12, width: 1280, height: sb.height + 24 });
  await page.context().close();
}

{
  const page = await session();
  await page.getByRole("button", { name: "Развернуть все" }).click();
  await settle(page);
  const g = group(page, "ChatGPT");
  await g.getByRole("button", { name: "Настройки группы" }).click();
  await settle(page);
  const d = page.locator("[role=dialog]").last();
  for (const u of ["https://lists.example.invalid/openai.srs", "https://lists.example.invalid/ai-services.txt"]) {
    await d.locator("#gd-url").fill(u);
    await d.getByRole("button", { name: "Добавить список" }).click();
    await settle(page);
  }
  await d.getByRole("button", { name: "Сохранить" }).last().click();
  await settle(page);
  for (let i = 0; i < 5 && (await g.innerText()).includes("ещё не обновлялся"); i++) {
    await page.getByRole("button", { name: /Сохранить изменения/ }).first().click({ timeout: 3000 }).catch((e) => console.log(e.message));
    await settle(page, 12000);
  }
  for (let i = 0; i < 12 && (await g.innerText()).includes("fetch failed"); i++) {
    await g.getByRole("button", { name: "Обновить этот список" }).nth(i % 2).click();
    await settle(page, 6000);
  }
  await page.mouse.move(0, 0);
  await settle(page, 300);
  await page.setViewportSize({ width: 1280, height: 1400 });
  await settle(page);
  const gb = (await g.boundingBox())!;
  await shot(page, "list-group.png", { x: 0, y: gb.y - 12, width: 1280, height: 860 });
  await page.context().close();
}

{
  const page = await session({ memory: true });
  await tab(page, "Туннели");
  await settle(page, 1500);
  const card = page.locator('.card[data-tunnel="dpi"]');
  await card.getByRole("button", { name: "Развернуть", exact: true }).click();
  await settle(page, 2500);
  await page.setViewportSize({ width: 1280, height: 1400 });
  await settle(page);
  const cb = (await card.boundingBox())!;
  const mem = (await card.locator("[data-desync-memory]").boundingBox())!;
  await shot(page, "tunnel-desync.png", { x: 0, y: cb.y - 12, width: 1280, height: mem.y + mem.height - cb.y + 16 });
  await page.context().close();
}

{
  const page = await session({ strategies: true });
  await page.setViewportSize({ width: 1280, height: 1400 });
  await tab(page, "Туннели");
  await settle(page, 1500);
  const section = page.locator("[data-strategies]");
  await section.scrollIntoViewIfNeeded();
  await element(section, "strategies.png", 12);

  const dialog = page.locator("[role=dialog]").last();
  const window = async (name: string) => {
    await page.mouse.move(0, 0);
    await settle(page);
    const box = (await dialog.boundingBox())!;
    await shot(page, name, { x: box.x - 16, y: box.y - 16, width: box.width + 32, height: box.height + 32 });
  };

  await section.locator("[data-strategies-add]").click();
  await dialog.getByLabel("Вставьте всё, что нашли: одну стратегию или целый конфиг nfqws2").fill(PASTE);
  for (const host of ["youtube.com", "rutracker.org"]) {
    await dialog.getByRole("button", { name: `Не проверять на ${host}` }).click();
  }
  for (const host of ["instagram.com", "youtube.com"]) {
    await dialog.getByLabel("Ещё сайт").fill(host);
    await dialog.getByLabel("Ещё сайт").press("Enter");
  }
  await settle(page, 1500);
  await dialog.locator("[data-check-button]").click();
  await dialog.getByRole("button", { name: "Проверить снова" }).waitFor({ timeout: 120000 });
  await dialog.locator("textarea").evaluate((el: HTMLTextAreaElement) => el.scrollTo(0, 0));
  await window("strategies-check.png");
  await page.keyboard.press("Escape");
  await settle(page);

  await section.locator("[data-strategies-find]").click();
  await dialog.locator("input.site").fill("youtube.com");
  await dialog.locator("[data-find-button]").click();
  await dialog.locator("[data-search-summary]").filter({ hasText: "Прошли все" }).waitFor({ timeout: 120000 });
  await window("strategies-find.png");
  await page.keyboard.press("Escape");

  await tab(page, "Группы");
  const g = group(page, "Desync");
  await g.locator("[data-collapsible-trigger]").first().click();
  await settle(page);
  await g.locator("[data-rule-strategy]").first().click();
  await element(g, "rule-strategy.png", 12);
  await page.context().close();
}

await browser.close();
