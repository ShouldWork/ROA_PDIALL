import { Box, Typography } from '@mui/material';
import { DISPLAY_FONT } from '../../../theme';

/**
 * Renders article body text with a deliberately tiny format: blank lines
 * separate paragraphs, lines starting with "## " become section headings,
 * "- " / "* " become bullets, "1. " (any number) become numbered steps.
 * Plain text in, React elements out — nothing is parsed as HTML, so
 * technician-authored or admin-authored content can never inject markup.
 * The subset is documented in the editor's helper text; anything else
 * renders as a plain paragraph.
 */

const BULLET = /^[-*]\s+/;
const NUMBER = /^\d+[.)]\s+/;

function parseBlocks(text) {
  const blocks = [];
  let list = null; // { ordered, items }

  const flushList = () => {
    if (list) { blocks.push(list); list = null; }
  };

  for (const rawLine of (text ?? '').split('\n')) {
    const line = rawLine.trim();
    if (!line) { flushList(); continue; }

    if (line.startsWith('## ')) {
      flushList();
      blocks.push({ heading: line.slice(3).trim() });
    } else if (BULLET.test(line)) {
      if (!list || list.ordered) { flushList(); list = { ordered: false, items: [] }; }
      list.items.push(line.replace(BULLET, ''));
    } else if (NUMBER.test(line)) {
      if (!list || !list.ordered) { flushList(); list = { ordered: true, items: [] }; }
      list.items.push(line.replace(NUMBER, ''));
    } else {
      flushList();
      blocks.push({ paragraph: line });
    }
  }
  flushList();
  return blocks;
}

export default function ProseBody({ text }) {
  const blocks = parseBlocks(text);

  return (
    <Box>
      {blocks.map((block, i) => {
        if (block.heading) {
          return (
            <Typography
              key={i}
              variant="subtitle1"
              sx={{
                fontFamily: DISPLAY_FONT,
                fontWeight: 700,
                letterSpacing: 0.4,
                textTransform: 'uppercase',
                fontSize: 15,
                mt: i === 0 ? 0 : 2.5,
                mb: 1,
              }}
            >
              {block.heading}
            </Typography>
          );
        }
        if (block.items) {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <Box key={i} component={ListTag} sx={{ my: 1, pl: 3 }}>
              {block.items.map((item, j) => (
                <Typography key={j} component="li" variant="body1" sx={{ mb: 0.75, lineHeight: 1.6 }}>
                  {item}
                </Typography>
              ))}
            </Box>
          );
        }
        return (
          <Typography key={i} variant="body1" sx={{ mb: 1.5, lineHeight: 1.65 }}>
            {block.paragraph}
          </Typography>
        );
      })}
    </Box>
  );
}
