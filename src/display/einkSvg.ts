import { loadAvatarDataUri } from '../bot/avatars.js';
import type { DashboardViewModel, DisplayTextSize } from './viewModel.js';

const EINK_TEXT_SCALE: Record<DisplayTextSize, number> = {
  small: 0.9,
  normal: 1,
  large: 1.08,
  xlarge: 1.15,
};

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function estimateTextWidthPx(text: string, fontSize: number, bold = false): number {
  let em = 0;
  for (const ch of text) {
    if (ch === ' ') {
      em += 0.3;
    } else if ("ilIjtfr.,:;!'|·".includes(ch)) {
      em += 0.32;
    } else if ('mwMW@'.includes(ch)) {
      em += 0.88;
    } else if (ch >= 'A' && ch <= 'Z') {
      em += 0.7;
    } else if (ch >= '0' && ch <= '9') {
      em += 0.58;
    } else {
      em += 0.54;
    }
  }
  const weightFactor = bold ? 1.06 : 1.0;
  return em * fontSize * weightFactor;
}

function wrapText(
  text: string,
  maxWidthPx: number,
  fontSize: number,
  maxLines: number,
  bold = false,
  ellipsis = true,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidthPx(candidate, fontSize, bold) <= maxWidthPx) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) {
        break;
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (ellipsis && lines.length === maxLines) {
    const consumed = lines.join(' ').split(/\s+/).length;
    if (consumed < words.length) {
      let last = lines[maxLines - 1];
      while (last.length > 1 && estimateTextWidthPx(`${last}…`, fontSize, bold) > maxWidthPx) {
        last = last.slice(0, -1).trimEnd();
      }
      lines[maxLines - 1] = `${last}…`;
    }
  }

  return lines;
}

export type EinkTheme = 'light' | 'dark' | 'auto';

export interface EinkRenderOptions {
  width?: number;
  height?: number;
  avatarDir?: string;
  theme?: EinkTheme;
}

/**
 * Generates a crisp, pure high-contrast monochrome SVG optimized for e-ink displays
 * (default 800x480, suitable for Waveshare 7.5", Inkplate 6, TRMNL, Kindle, etc.).
 * Supports light mode, inverted dark mode, or auto (follows vm.isNightMode).
 */
export function renderEinkSvg(vm: DashboardViewModel, options: EinkRenderOptions = {}): string {
  const width = Math.max(400, Math.min(2400, Math.round(options.width ?? 800)));
  const height = Math.max(300, Math.min(2400, Math.round(options.height ?? 480)));
  const theme = options.theme ?? 'auto';
  const isDark = theme === 'dark' || (theme === 'auto' && vm.isNightMode);

  const bg = isDark ? '#000000' : '#FFFFFF';
  const ink = isDark ? '#FFFFFF' : '#000000';
  const mutedInk = isDark ? '#D8D8D8' : '#222222';
  const subtleInk = isDark ? '#AAAAAA' : '#555555';
  const dividerInk = isDark ? '#555555' : '#B0B0B0';

  const font = 'Liberation Sans, Helvetica Neue, Arial, DejaVu Sans, sans-serif';
  const scale = EINK_TEXT_SCALE[vm.displayTextSize ?? 'normal'] ?? 1;
  const fs = (px: number) => Math.round(px * scale);
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 800 480">`,
    `<rect x="0" y="0" width="800" height="480" fill="${bg}" />`,
  );

  // Header bar: Day + Part of day (left) & Large Clock (right)
  const headerScale = 1 + (scale - 1) * 0.5;
  parts.push(
    `<text x="28" y="54" font-family="${font}" font-size="${Math.round(38 * headerScale)}" font-weight="700" fill="${ink}">${escapeXml(vm.weekday)} · ${escapeXml(vm.partOfDayLabel)}</text>`,
    `<text x="28" y="84" font-family="${font}" font-size="${Math.round(22 * headerScale)}" font-weight="500" fill="${mutedInk}">${escapeXml(vm.shortDate)}</text>`,
    `<text x="772" y="64" text-anchor="end" font-family="${font}" font-size="${Math.round(52 * headerScale)}" font-weight="700" fill="${ink}">${escapeXml(vm.timeString)}</text>`,
  );

  // 50% / 50% column geometry inside 800x480 (left: 28..384 = 356px, gutter: 32px, right: 416..772 = 356px)
  const LEFT_X = 28;
  const LEFT_END = 384;
  const LEFT_W = LEFT_END - LEFT_X;
  const RIGHT_X = 416;
  const RIGHT_END = 772;
  const RIGHT_W = RIGHT_END - RIGHT_X;

  // --- LEFT COLUMN TOP (50%): EVENING DINNER (borderless; bottom divider only if activities follow) ---
  const dinner = vm.featuredDinner ?? vm.todayMeals[0] ?? null;
  const visibleActivities = (vm.todayActivities ?? []).slice(0, 3);
  const hasActivities = visibleActivities.length > 0;
  let leftVisualBottom = 128;

  const showNightCard = Boolean(vm.isNightMode && vm.nightCard?.enabled);
  if (showNightCard) {
    // Calm crescent moon icon + night reassurance message in place of meal during night hours
    const iconX = LEFT_X;
    const iconY = 128;
    parts.push(
      `<g fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">`,
      `<path d="M ${iconX + 20} ${iconY + 13} A 9 9 0 1 1 ${iconX + 11} ${iconY + 4} A 7 7 0 0 0 ${iconX + 20} ${iconY + 13} Z" />`,
      `</g>`,
      `<text x="${LEFT_X + 32}" y="146" font-family="${font}" font-size="16" font-weight="700" fill="${ink}">${escapeXml(vm.labels.nightCardBadge || vm.partOfDayLabel)}</text>`,
    );

    const baseTitleSize = fs(24);
    const titleLines = wrapText(vm.nightCard.title, LEFT_W, baseTitleSize, 3, true, false);
    const descSize = fs(17);
    const descLines = vm.nightCard.description
      ? wrapText(vm.nightCard.description, LEFT_W, descSize, 3, false, false)
      : [];
    const titleFontSize = titleLines.length >= 3 ? fs(22) : baseTitleSize;
    const titleLineHeight = Math.round(titleFontSize * 1.32);

    let lastBaseline = 186;
    let textY = 186;
    for (const line of titleLines) {
      parts.push(
        `<text x="${LEFT_X}" y="${textY}" font-family="${font}" font-size="${titleFontSize}" font-weight="700" fill="${ink}">${escapeXml(line)}</text>`,
      );
      lastBaseline = textY;
      textY += titleLineHeight;
    }

    if (descLines.length > 0) {
      let descY = lastBaseline + Math.round(descSize * 1.7);
      for (const line of descLines) {
        parts.push(
          `<text x="${LEFT_X}" y="${descY}" font-family="${font}" font-size="${descSize}" font-weight="500" fill="${mutedInk}">${escapeXml(line)}</text>`,
        );
        lastBaseline = descY;
        descY += Math.round(descSize * 1.3);
      }
    }
    leftVisualBottom = lastBaseline + 5;
  } else if (!dinner) {
    const emptyLines = wrapText(vm.labels.mealsEmpty, LEFT_W, 18, 3, false, false);
    emptyLines.forEach((line, idx) => {
      parts.push(
        `<text x="${LEFT_X}" y="${146 + idx * 26}" font-family="${font}" font-size="18" fill="${mutedInk}">${escapeXml(line)}</text>`,
      );
    });
    leftVisualBottom = 146 + Math.max(0, emptyLines.length - 1) * 26 + 4;
  } else {
    const isToday = dinner.isToday;
    const badgeBg = isToday ? ink : bg;
    const badgeInk = isToday ? bg : ink;
    const badgeBorder = !isToday ? ` stroke="${ink}" stroke-width="1.5"` : '';

    // Crisp monochrome dinner cloche icon
    const iconX = LEFT_X;
    const iconY = 130;
    parts.push(
      `<g fill="none" stroke="${ink}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">`,
      `<circle cx="${iconX + 12}" cy="${iconY + 4}" r="2" fill="${ink}" />`,
      `<path d="M ${iconX + 2} ${iconY + 18} A 10 10 0 0 1 ${iconX + 22} ${iconY + 18}" />`,
      `<line x1="${iconX}" y1="${iconY + 19}" x2="${iconX + 24}" y2="${iconY + 19}" />`,
      `</g>`,
    );

    // Badge pill (top-right of 40% left column)
    const badgeText = dinner.badgeLabel.toUpperCase();
    const badgeWidth = Math.max(76, badgeText.length * 8.5 + 22);
    const badgeX = LEFT_END - badgeWidth;
    parts.push(
      `<rect x="${badgeX}" y="126" width="${badgeWidth}" height="28" rx="14" fill="${badgeBg}"${badgeBorder} />`,
      `<text x="${badgeX + badgeWidth / 2}" y="145" text-anchor="middle" font-family="${font}" font-size="13" font-weight="700" fill="${badgeInk}">${escapeXml(badgeText)}</text>`,
    );

    // Day & time label next to icon
    parts.push(
      `<text x="${LEFT_X + 32}" y="146" font-family="${font}" font-size="16" font-weight="700" fill="${ink}">${escapeXml(dinner.dayLabel)}</text>`,
    );

    // Clear dinner dish title sized cleanly for 50% column (356px wide)
    const baseTitleSize = fs(24);
    const titleLines = wrapText(dinner.title, LEFT_W, baseTitleSize, 3, true, false);
    const descSize = fs(17);
    const descLines = dinner.description
      ? wrapText(dinner.description, LEFT_W, descSize, hasActivities ? 2 : 3, false, false)
      : [];
    const titleFontSize = titleLines.length >= 3 ? fs(22) : baseTitleSize;
    const titleLineHeight = Math.round(titleFontSize * 1.32);

    let lastBaseline = 186;
    let textY = 186;
    for (const line of titleLines) {
      parts.push(
        `<text x="${LEFT_X}" y="${textY}" font-family="${font}" font-size="${titleFontSize}" font-weight="700" fill="${ink}">${escapeXml(line)}</text>`,
      );
      lastBaseline = textY;
      textY += titleLineHeight;
    }

    if (descLines.length > 0) {
      let descY = lastBaseline + Math.round(descSize * 1.7);
      for (const line of descLines) {
        parts.push(
          `<text x="${LEFT_X}" y="${descY}" font-family="${font}" font-size="${descSize}" font-weight="500" fill="${mutedInk}">${escapeXml(line)}</text>`,
        );
        lastBaseline = descY;
        descY += Math.round(descSize * 1.3);
      }
    }
    leftVisualBottom = lastBaseline + 5;
  }

  // Equal visual gap (18px above, 18px below) around every divider line
  const GAP = 18;

  // Bottom divider under dinner ONLY when activities follow below
  if (hasActivities) {
    const divY = leftVisualBottom + GAP;
    let actBaseline = divY + GAP + 13;

    // Pre-filter to only activities whose full wrapped text fits cleanly above y=466 (no ellipsis)
    const ACT_GAP = 10;
    const actTimeSize = fs(15);
    const actTitleSize = fs(18);
    const actTitleLH = Math.round(actTitleSize * 1.22);
    const actLocSize = fs(15);
    const actLocLH = Math.round(actLocSize * 1.26);
    const timeColW = Math.round(actTimeSize * 7.2);
    const titleX = LEFT_X + timeColW;
    const preparedActivities = visibleActivities.map((act) => {
      const nowText = (vm.labels.nowBadge || 'NU').toUpperCase();
      const nowW = act.isNow ? Math.max(48, nowText.length * 9 + 18) : 0;
      const titleW = Math.max(120, LEFT_END - titleX - (act.isNow ? nowW + 8 : 0));
      const locW = Math.max(120, LEFT_END - titleX);
      return {
        act,
        nowText,
        nowW,
        titleLines: wrapText(act.title, titleW, actTitleSize, 3, true, false),
        locLines: act.location ? wrapText(act.location, locW, actLocSize, 2, false, false) : [],
      };
    });
    const activitiesToRender: typeof preparedActivities = [];
    let simBaseline = actBaseline;
    for (const item of preparedActivities) {
      const titleEnd = simBaseline + Math.max(0, item.titleLines.length - 1) * actTitleLH;
      const neededBottom =
        item.locLines.length > 0
          ? titleEnd + actLocLH + 2 + Math.max(0, item.locLines.length - 1) * actLocLH + 4
          : titleEnd + 5;
      if (neededBottom > 466) break;
      activitiesToRender.push(item);
      simBaseline = neededBottom + ACT_GAP * 2 + 13;
    }

    if (activitiesToRender.length > 0) {
      parts.push(
        `<line x1="${LEFT_X}" y1="${divY}" x2="${LEFT_END}" y2="${divY}" stroke="${dividerInk}" stroke-width="1" />`,
      );
    }

    activitiesToRender.forEach(({ act, nowText, nowW, titleLines, locLines }, idx) => {
      const hasMoreBelow = idx < activitiesToRender.length - 1;
      parts.push(
        `<text x="${LEFT_X}" y="${actBaseline}" font-family="${font}" font-size="${actTimeSize}" font-weight="700" fill="${ink}">${escapeXml(act.timeRange)}</text>`,
      );

      if (act.isNow) {
        const nowX = LEFT_END - nowW;
        parts.push(
          `<rect x="${nowX}" y="${actBaseline - 15}" width="${nowW}" height="22" rx="11" fill="${ink}" />`,
          `<text x="${nowX + nowW / 2}" y="${actBaseline}" text-anchor="middle" font-family="${font}" font-size="12" font-weight="700" fill="${bg}">${escapeXml(nowText)}</text>`,
        );
      }

      let lastLineY = actBaseline;
      titleLines.forEach((line, lineIdx) => {
        const y = actBaseline + lineIdx * actTitleLH;
        parts.push(
          `<text x="${titleX}" y="${y}" font-family="${font}" font-size="${actTitleSize}" font-weight="700" fill="${ink}">${escapeXml(line)}</text>`,
        );
        lastLineY = y;
      });

      let itemVisualBottom = lastLineY + 5;
      if (locLines.length > 0) {
        locLines.forEach((line, lineIdx) => {
          const y = lastLineY + actLocLH + 2 + lineIdx * actLocLH;
          parts.push(
            `<text x="${titleX}" y="${y}" font-family="${font}" font-size="${actLocSize}" font-weight="500" fill="${mutedInk}">${escapeXml(line)}</text>`,
          );
          itemVisualBottom = y + 4;
        });
      }

      if (hasMoreBelow) {
        const actDivY = itemVisualBottom + ACT_GAP;
        parts.push(
          `<line x1="${LEFT_X}" y1="${actDivY}" x2="${LEFT_END}" y2="${actDivY}" stroke="${dividerInk}" stroke-width="1" />`,
        );
        actBaseline = actDivY + ACT_GAP + 13;
      }
      leftVisualBottom = itemVisualBottom;
    });
  }

  // Optional Beta daily reminders below meals/activities on the left column
  const visibleReminders = vm.remindersMode !== 'off' ? (vm.todayReminders ?? []).slice(0, 3) : [];
  if (visibleReminders.length > 0) {
    const remDivY = leftVisualBottom + GAP;
    const remTitleSize = fs(17);
    const remLineLH = Math.round(remTitleSize * 1.26);
    const isCheckable = vm.remindersMode === 'checkable';
    const remTextX = LEFT_X + (isCheckable ? 26 : 16);
    const remTextW = LEFT_END - remTextX;

    let simBaseline = remDivY + GAP + 14;
    const preparedReminders = visibleReminders.map((rem) => ({
      rem,
      lines: wrapText(`${rem.time} · ${rem.title}`, remTextW, remTitleSize, 2, true, false),
    }));
    const remindersToRender: typeof preparedReminders = [];
    for (const item of preparedReminders) {
      const neededBottom = simBaseline + Math.max(0, item.lines.length - 1) * remLineLH + 6;
      if (neededBottom > 466) break;
      remindersToRender.push(item);
      simBaseline = neededBottom + 14;
    }

    if (remindersToRender.length > 0) {
      parts.push(
        `<line x1="${LEFT_X}" y1="${remDivY}" x2="${LEFT_END}" y2="${remDivY}" stroke="${dividerInk}" stroke-width="1" />`,
      );
      let remY = remDivY + GAP + 14;
      for (const { rem, lines } of remindersToRender) {
        const textColor = rem.isCompleted ? mutedInk : ink;
        const strike = rem.isCompleted ? ' text-decoration="line-through"' : '';
        if (isCheckable) {
          const boxY = remY - 13;
          parts.push(
            `<rect x="${LEFT_X}" y="${boxY}" width="16" height="16" rx="3" fill="none" stroke="${textColor}" stroke-width="1.6" />`,
            ...(rem.isCompleted
              ? [
                  `<polyline points="${LEFT_X + 3.5},${boxY + 8.5} ${LEFT_X + 6.8},${boxY + 11.8} ${LEFT_X + 12.8},${boxY + 4.5}" fill="none" stroke="${textColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />`,
                ]
              : []),
          );
        } else {
          parts.push(`<circle cx="${LEFT_X + 5}" cy="${remY - 5}" r="3" fill="${textColor}" />`);
        }

        let lastY = remY;
        for (const line of lines) {
          parts.push(
            `<text x="${remTextX}" y="${lastY}" font-family="${font}" font-size="${remTitleSize}" font-weight="600" fill="${textColor}"${strike}>${escapeXml(line)}</text>`,
          );
          lastY += remLineLH;
        }
        remY = lastY + 8;
      }
    }
  }

  // --- RIGHT COLUMN TOP (50%): VISITS (borderless; equal-gap dividers only between visits or before messages) ---
  let rightTop = 128;
  let visitAvatarIdx = 0;
  const renderVisitAvatarSvg = (
    avatarUrl: string,
    name: string,
    cx: number,
    cy: number,
    r: number,
  ) => {
    const dataUri = loadAvatarDataUri(avatarUrl, options.avatarDir);
    if (dataUri) {
      const clipId = `visit-avatar-clip-${visitAvatarIdx++}`;
      parts.push(
        `<defs><clipPath id="${clipId}"><circle cx="${cx}" cy="${cy}" r="${r}" /></clipPath></defs>`,
        `<image href="${dataUri}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`,
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${ink}" stroke-width="1.5" />`,
      );
    } else {
      const initial = (name.trim()[0] ?? 'F').toUpperCase();
      parts.push(
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${bg}" stroke="${ink}" stroke-width="1.5" />`,
        `<text x="${cx}" y="${cy + 6}" text-anchor="middle" font-family="${font}" font-size="16" font-weight="700" fill="${ink}">${escapeXml(initial)}</text>`,
      );
    }
  };

  const visibleMessages = vm.messages.slice(0, 2);
  const hasMessages = visibleMessages.length > 0;

  if (vm.todayVisits.length > 0) {
    const shownVisits = vm.todayVisits.slice(0, 2);
    const visitTextWidth = RIGHT_W - 44 - 14;
    const visitDaySize = fs(18);
    const visitWhoSize = fs(22);
    const visitNoteSize = fs(16);
    shownVisits.forEach((visit, idx) => {
      const who = visit.relationship
        ? `${visit.visitorName} (${visit.relationship})`
        : visit.visitorName;
      const dayLines = wrapText(visit.dayLabel, visitTextWidth, visitDaySize, 3, true, false);
      const whoLines = wrapText(who, visitTextWidth, visitWhoSize, 3, true, false);
      const noteLines = visit.note
        ? wrapText(visit.note, visitTextWidth, visitNoteSize, 3, false, false)
        : [];

      let lineY = rightTop + 14;
      let lastBaseline = lineY;
      for (const line of dayLines) {
        parts.push(
          `<text x="${RIGHT_X}" y="${lineY}" font-family="${font}" font-size="${visitDaySize}" font-weight="700" fill="${ink}">${escapeXml(line)}</text>`,
        );
        lastBaseline = lineY;
        lineY += Math.round(visitDaySize * 1.24);
      }

      lineY = lastBaseline + Math.round(visitWhoSize * 1.24);
      for (const line of whoLines) {
        parts.push(
          `<text x="${RIGHT_X}" y="${lineY}" font-family="${font}" font-size="${visitWhoSize}" font-weight="700" fill="${ink}">${escapeXml(line)}</text>`,
        );
        lastBaseline = lineY;
        lineY += Math.round(visitWhoSize * 1.2);
      }

      if (noteLines.length > 0) {
        lineY = lastBaseline + Math.round(visitNoteSize * 1.48);
        for (const line of noteLines) {
          parts.push(
            `<text x="${RIGHT_X}" y="${lineY}" font-family="${font}" font-size="${visitNoteSize}" fill="${mutedInk}">${escapeXml(line)}</text>`,
          );
          lastBaseline = lineY;
          lineY += Math.round(visitNoteSize * 1.3);
        }
      }
      const textBottom = lastBaseline + 4;
      const avatarR = 22;
      const avatarCy = Math.max(rightTop + avatarR, Math.round((rightTop + textBottom) / 2));
      renderVisitAvatarSvg(
        visit.visitorAvatar,
        visit.visitorName,
        RIGHT_END - avatarR,
        avatarCy,
        avatarR,
      );
      const itemVisualBottom = Math.max(textBottom, avatarCy + avatarR);

      const hasAnotherVisit = idx < shownVisits.length - 1;
      if (hasAnotherVisit || hasMessages) {
        const divY = itemVisualBottom + GAP;
        parts.push(
          `<line x1="${RIGHT_X}" y1="${divY}" x2="${RIGHT_END}" y2="${divY}" stroke="${dividerInk}" stroke-width="1" />`,
        );
        rightTop = divY + GAP;
      } else {
        rightTop = itemVisualBottom;
      }
    });
  } else {
    const emptyVisitLines = wrapText(vm.labels.visitsEmptyToday, RIGHT_W, 18, 3, false, false);
    emptyVisitLines.forEach((line, idx) => {
      parts.push(
        `<text x="${RIGHT_X}" y="${146 + idx * 26}" font-family="${font}" font-size="18" fill="${mutedInk}">${escapeXml(line)}</text>`,
      );
    });
    let itemVisualBottom = 146 + Math.max(0, emptyVisitLines.length - 1) * 26 + 4;

    if (vm.nextUpcomingVisit) {
      const v = vm.nextUpcomingVisit;
      const upcomingTextWidth = RIGHT_W - 40 - 14;
      const who = v.relationship ? `${v.visitorName} (${v.relationship})` : v.visitorName;
      const headerLines = wrapText(v.dayLabel, upcomingTextWidth, 15, 3, true, false);
      const whoLines = wrapText(who, upcomingTextWidth, 20, 3, true, false);

      const upTop = itemVisualBottom + 14;
      let lineY = upTop + 12;
      let lastBaseline = lineY;
      for (const line of headerLines) {
        parts.push(
          `<text x="${RIGHT_X}" y="${lineY}" font-family="${font}" font-size="15" font-weight="700" fill="${mutedInk}">${escapeXml(line)}</text>`,
        );
        lastBaseline = lineY;
        lineY += 19;
      }

      lineY = lastBaseline + 25;
      for (const line of whoLines) {
        parts.push(
          `<text x="${RIGHT_X}" y="${lineY}" font-family="${font}" font-size="20" font-weight="700" fill="${ink}">${escapeXml(line)}</text>`,
        );
        lastBaseline = lineY;
        lineY += 24;
      }

      const textBottom = lastBaseline + 4;
      const avatarR = 20;
      const avatarCy = Math.max(upTop + avatarR, Math.round((upTop + textBottom) / 2));
      renderVisitAvatarSvg(v.visitorAvatar, v.visitorName, RIGHT_END - avatarR, avatarCy, avatarR);
      itemVisualBottom = Math.max(textBottom, avatarCy + avatarR);
    }

    if (hasMessages) {
      const divY = itemVisualBottom + GAP;
      parts.push(
        `<line x1="${RIGHT_X}" y1="${divY}" x2="${RIGHT_END}" y2="${divY}" stroke="${dividerInk}" stroke-width="1" />`,
      );
      rightTop = divY + GAP;
    }
  }

  // --- RIGHT COLUMN BOTTOM (50%): FAMILY MESSAGES (equal-gap divider only between multiple messages) ---
  if (hasMessages) {
    const msgSize = fs(19);
    const msgLH = Math.round(msgSize * 1.32);
    const sigSize = fs(17);
    let msgBaseline = rightTop + 14;
    parts.push(
      `<text x="${RIGHT_X}" y="${msgBaseline}" font-family="${font}" font-size="${msgSize}" font-weight="700" fill="${ink}">${escapeXml(vm.labels.messagesTitle)}</text>`,
    );
    msgBaseline += Math.round(msgSize * 1.48);

    const maxLinesPerMsg = visibleMessages.length > 1 ? 3 : 4;
    visibleMessages.forEach((msg, idx) => {
      if (msgBaseline > 425) return;
      const msgLines = wrapText(msg.displayText, RIGHT_W, msgSize, maxLinesPerMsg, false, false);
      for (const line of msgLines) {
        parts.push(
          `<text x="${RIGHT_X}" y="${msgBaseline}" font-family="${font}" font-size="${msgSize}" font-weight="500" fill="${ink}">${escapeXml(line)}</text>`,
        );
        msgBaseline += msgLH;
      }
      const sigBaseline = Math.min(msgBaseline + 4, 446);
      const msgAvatarUri = loadAvatarDataUri(msg.senderAvatar, options.avatarDir);
      if (msgAvatarUri) {
        const avatarR = 13;
        const avatarCx = RIGHT_END - avatarR;
        const avatarCy = sigBaseline - 5;
        const clipId = `msg-avatar-clip-${idx}`;
        parts.push(
          `<defs><clipPath id="${clipId}"><circle cx="${avatarCx}" cy="${avatarCy}" r="${avatarR}" /></clipPath></defs>`,
          `<image href="${msgAvatarUri}" x="${avatarCx - avatarR}" y="${avatarCy - avatarR}" width="${avatarR * 2}" height="${avatarR * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`,
          `<circle cx="${avatarCx}" cy="${avatarCy}" r="${avatarR}" fill="none" stroke="${ink}" stroke-width="1.2" />`,
          `<text x="${avatarCx - avatarR - 8}" y="${sigBaseline}" text-anchor="end" font-family="${font}" font-size="${sigSize}" font-weight="700" fill="${ink}">${escapeXml(msg.senderName)}</text>`,
        );
      } else {
        parts.push(
          `<text x="${RIGHT_END}" y="${sigBaseline}" text-anchor="end" font-family="${font}" font-size="${sigSize}" font-weight="700" fill="${ink}">${escapeXml(msg.senderName)}</text>`,
        );
      }

      if (idx < visibleMessages.length - 1 && sigBaseline < 398) {
        const divY = sigBaseline + 4 + 14;
        parts.push(
          `<line x1="${RIGHT_X}" y1="${divY}" x2="${RIGHT_END}" y2="${divY}" stroke="${dividerInk}" stroke-width="1" />`,
        );
        msgBaseline = divY + 14 + 14;
      }
    });
  }

  // Footer
  parts.push(
    `<text x="776" y="468" text-anchor="end" font-family="${font}" font-size="12" fill="${subtleInk}">${escapeXml(vm.labels.updatedAt)} ${escapeXml(vm.timeString)}</text>`,
    `</svg>`,
  );

  return parts.join('\n');
}
