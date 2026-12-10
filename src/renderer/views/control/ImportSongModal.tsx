/**
 * renderer/views/control/ImportSongModal -- Dark focus-trapped modal for pasting/dropping lyrics with maxLinesPerSlide auto-split prompt.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, shared/lyrics, control-store, and settings-store)
 * Invariant: Uses studio TextInput/Textarea/NumberInput/Modal primitives only; shows live parsed section/slide counts before importing.
 */
import { useEffect, useMemo, useState } from 'react';
import { parseLyricsText } from '../../../shared/lyrics';
import { useControlStore } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { Badge, Button, Modal, NumberInput, TextInput, Textarea } from '../ui';

/**
 * Render the Import Song dialog allowing operators to paste or review dropped `.txt` lyrics
 * and configure `maxLinesPerSlide` before writing canonical `lyrics.txt` + `song.json`.
 */
export function ImportSongModal() {
  const open = useControlStore((s) => s.importSongModalOpen);
  const draft = useControlStore((s) => s.importSongDraft);
  const closeImportSongModal = useControlStore((s) => s.closeImportSongModal);
  const importSong = useControlStore((s) => s.importSong);
  const default_max_lines = useSettingsStore((s) => s.library.maxLinesPerSlide);

  const [title_fallback, setTitleFallback] = useState('');
  const [lyrics_text, setLyricsText] = useState('');
  const [max_lines, setMaxLines] = useState(default_max_lines);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setTitleFallback(draft?.titleFallback ?? '');
    setLyricsText(draft?.lyricsText ?? '');
    setMaxLines(default_max_lines);
    setSubmitting(false);
  }, [open, draft, default_max_lines]);

  const preview_summary = useMemo(() => {
    if (!lyrics_text.trim()) {
      return { sections: 0, slides: 0 };
    }
    const parsed = parseLyricsText(lyrics_text, {
      maxLinesPerSlide: max_lines,
      titleFallback: title_fallback
    });
    const slide_count = parsed.sections.reduce((acc, sec) => acc + sec.slides.length, 0);
    return { sections: parsed.sections.length, slides: slide_count };
  }, [lyrics_text, max_lines, title_fallback]);

  const can_submit = lyrics_text.trim().length > 0 && !submitting;

  const handleSubmit = async (): Promise<void> => {
    if (!can_submit) {
      return;
    }
    setSubmitting(true);
    try {
      await importSong({
        lyricsText: lyrics_text,
        titleFallback: title_fallback.trim() || undefined,
        maxLinesPerSlide: max_lines
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next_open) => {
        if (!next_open) {
          closeImportSongModal();
        }
      }}
      title="Import Song"
      description="Paste song lyrics or drop a .txt file. Choose how many lines fit per slide."
      footer={
        <>
          <Button size="sm" variant="secondary" onClick={closeImportSongModal}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={!can_submit}
            onClick={() => void handleSubmit()}
          >
            Import Song
          </Button>
        </>
      }
    >
      <div className="studio-import-form">
        <div className="studio-import-top-row">
          <div className="studio-import-title-field">
            <TextInput
              label="Title (optional)"
              value={title_fallback}
              onChange={(event) => setTitleFallback(event.target.value)}
              placeholder="Auto-detected from Title: header or first line"
            />
          </div>
          <NumberInput
            label="Max lines per slide"
            value={max_lines}
            min={1}
            max={12}
            step={1}
            onChange={setMaxLines}
          />
        </div>

        <Textarea
          label="Lyrics"
          rows={9}
          value={lyrics_text}
          onChange={(event) => setLyricsText(event.target.value)}
          placeholder={'Title: Amazing Grace\nAuthor: John Newton\nKey: G\n\n[Verse 1]\n[G]Amazing grace...'}
        />

        <div className="studio-import-preview-meta">
          <Badge tone={preview_summary.slides > 0 ? 'accent' : 'neutral'}>
            {`${preview_summary.sections} sections · ${preview_summary.slides} slides`}
          </Badge>
          <span className="studio-meta-label">
            Inline [Chords] &amp; @note/@dwell directives strip cleanly from audience output.
          </span>
        </div>
      </div>
    </Modal>
  );
}
