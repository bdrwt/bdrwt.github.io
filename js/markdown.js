/**
 * Lightweight, XSS-safe Markdown-to-HTML renderer for Trust Activity stories.
 * Supports headings (##, ###), paragraphs, blockquotes (>), bullet lists (- / *),
 * bold (**text**), italic (*text*), inline code (`code`), and links ([label](url)).
 */
(function (global) {
  'use strict';

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(url) {
    var trimmed = String(url || '').trim();
    if (/^(https?:|mailto:|tel:|\/|#)/i.test(trimmed)) {
      return trimmed;
    }
    return '#';
  }

  function renderInline(text) {
    var html = escapeHtml(text);

    // Inline code
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Links [text](url)
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_, label, url) {
      var safeUrl = sanitizeUrl(url);
      var isExternal = /^https?:/i.test(safeUrl);
      var attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
      return '<a href="' + escapeHtml(safeUrl) + '"' + attrs + '>' + label + '</a>';
    });

    // Bold **text**
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    // Italic *text*
    html = html.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');

    return html;
  }

  function renderMarkdown(markdown) {
    if (!markdown) return '';

    var lines = String(markdown).replace(/\r\n/g, '\n').split('\n');
    var output = [];
    var inList = false;
    var paragraphLines = [];

    function flushParagraph() {
      if (paragraphLines.length) {
        output.push('<p>' + renderInline(paragraphLines.join(' ')) + '</p>');
        paragraphLines = [];
      }
    }

    function closeList() {
      if (inList) {
        output.push('</ul>');
        inList = false;
      }
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();

      if (!line) {
        flushParagraph();
        closeList();
        continue;
      }

      // Headings
      var headingMatch = line.match(/^(#{2,3})\s+(.+)$/);
      if (headingMatch) {
        flushParagraph();
        closeList();
        var level = headingMatch[1].length;
        output.push('<h' + level + '>' + renderInline(headingMatch[2]) + '</h' + level + '>');
        continue;
      }

      // Blockquote
      var quoteMatch = line.match(/^>\s*(.+)$/);
      if (quoteMatch) {
        flushParagraph();
        closeList();
        output.push('<blockquote>' + renderInline(quoteMatch[1]) + '</blockquote>');
        continue;
      }

      // Unordered list item
      var listMatch = line.match(/^[-*]\s+(.+)$/);
      if (listMatch) {
        flushParagraph();
        if (!inList) {
          output.push('<ul>');
          inList = true;
        }
        output.push('<li>' + renderInline(listMatch[1]) + '</li>');
        continue;
      }

      closeList();
      paragraphLines.push(line);
    }

    flushParagraph();
    closeList();

    return output.join('\n');
  }

  global.BDRWTMarkdown = {
    render: renderMarkdown,
    escapeHtml: escapeHtml
  };
})(window);
