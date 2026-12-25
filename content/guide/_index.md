---
title: Руководство
weight: 4
cascade:
  type: docs
---

Пара слов, которые встречаются на каждой странице:

- **Группа** — набор правил и интерфейс (набор интерфейсов), через который идёт трафик сайтов из этих правил. Группа — главная единица настройки в firc.
- **Правило** — что относится к группе: домен, маска, регулярное выражение или подсеть. Правило говорит, *что* направить, а *куда* — решает группа.
- **Интерфейс** — куда группа отправляет трафик: туннель firc (VLESS, Hysteria2, TrustTunnel или десинк), WireGuard, OpenVPN, второй провайдер. У группы может быть до четырёх интерфейсов, основной и резервные.

{{< cards >}}
  {{< card link="groups" title="Группы и правила" icon="view-list" subtitle="Что такое группа, типы правил, порядок групп, импорт и экспорт." >}}
  {{< card link="lists" title="Списки" icon="collection" subtitle="Правила по ссылке: поиск в каталоге, текстовый список или rule-set sing-box, обновление по расписанию." >}}
  {{< card link="devices" title="Устройства" icon="device-mobile" subtitle="Для каких устройств работает группа: политики Keenetic, MAC, адреса вручную." >}}
  {{< card link="interfaces" title="Интерфейсы и резервирование" icon="switch-horizontal" subtitle="Основной и резервные интерфейсы, проверка, блокировка, что бывает, когда все упали." >}}
  {{< card link="tunnels" title="Туннели" icon="link" subtitle="Встроенный клиент tunvless: VLESS, Hysteria2, TrustTunnel, выбор узлов, входящие порты." >}}
  {{< card link="desync" title="Desync" icon="puzzle" subtitle="Обход блокировок без сервера: свои стратегии, проверка и подбор, Discord и WireGuard." >}}
  {{< card link="desync-strategies" title="Как выбрать стратегию" icon="light-bulb" subtitle="Какие стратегии брать, из чего они состоят и как их проверять." >}}
  {{< card link="journal" title="Журнал, статистика и захват" icon="beaker" subtitle="События демона, ответы DNS, запросы за сутки и поиск трафика, который идёт мимо firc." >}}
  {{< card link="settings" title="Настройки" icon="adjustments" subtitle="Что применяется сразу, а что после перезапуска; DNS-прокси, пул адресов, порт." >}}
  {{< card link="update" title="Обновление" icon="refresh" subtitle="Обновление из веб-интерфейса и через opkg." >}}
{{< /cards >}}
