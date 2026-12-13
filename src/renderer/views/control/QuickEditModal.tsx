/**
 * renderer/views/control/QuickEditModal -- Fast canonical lyrics.txt modal editor with live section/slide preview and serializeLyrics re-formatting.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, shared/lyrics, and control-store)
 * Invariant: Live-edit safe — saving refreshes the open deck and disk immediately without disrupting projected Output until re-selected.
 */
import { useEffect, useMemo, useState } from 'react';
import { parseLyricsText, serializeLyrics } from '../../../shared/lyrics';
import { useControlStore } from '../../model/stores/control-store';
import { Badge, Button, Modal, Textarea } from '../ui';

/**
 * Render the Quick-Edit Lyrics modal for editing a song's canonical `lyrics.txt` directly.
 * Side effect: saves through `control-store.saveQuickEditLyrics` (atomic disk write + Undo/Redo entry).
 */
export function QuickEditModal() {
  const target = useControlStore((s) => s.quickEditSongTarget);
  const closeQuickEditModal = useControlStore((s) => s.closeQuickEditModal);
  const saveQuickEditLyrics = useControlStore((s) => s.saveQuickEditLyrics);
  const read_only = useControlStore((s) => s.libraryLock.readOnly);

  const [lyrics_text, setLyricsText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (target) {
      setLyricsText(target.lyricsRaw);
      setSubmitting(false);
    }
  }, [target]);

  const parsed_preview = useMemo(() => {
    if (!target) {
      return null;
    }
    return parseLyricsText(lyrics_text, {
      maxLinesPerSlide: target.maxLinesPerSlide,
      sectionTypes: target.sectionTypes,
      titleFallback: target.title
    });
  }, [lyrics_text, target]);

  const slide_count = useMemo(
    () => parsed_preview?.sections.reduce((acc, sec) => acc + sec.slides.length, 0) ?? 0,
    [parsed_preview]
  );

  const handleFormat = (): void => {
    if (!parsed_preview) {
      return;
    }
    setLyricsText(serializeLyrics(parsed_preview));
  };

  const handleSave = async (): Promise<void> => {
    if (!target || submitting || read_only) {
      return;
    }
    setSubmitting(true);
    try {
      const ok = await saveQuickEditLyrics(target.slug, lyrics_text);
      if (ok) {
        closeQuickEditModal();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={target !== null}
      onOpenChange={(next_open) => {
        if (!next_open) {
          closeQuickEditModal();
        }
      }}
      title={target ? `Quick Edit — ${target.title}` : 'Quick Edit Lyrics'}
      description="Edit canonical lyrics.txt ([Section], blank lines between slides, @note:, @dwell:). Live output updates when you re-select a slide."
      className="studio-quick-edit-modal"
      footer={
        <>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleFormat}
            disabled={!parsed_preview || submitting}
          >
            Format Lyrics
          </Button>
          <Button size="sm" variant="secondary" onClick={closeQuickEditModal}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant="primary"
            data-testid="quick-edit-save"
            disabled={!target || !lyrics_text.trim() || submitting || read_only}
            onClick={() => void handleSave()}
          >
            Save Lyrics
          </Button>
        </>
      }
    >
      <div className="studio-quick-edit-meta">
        <Badge tone="neutral" className="studio-mono">
          {`${parsed_preview?.sections.length ?? 0} sections · ${slide_count} slides`}
        </Badge>
        {target?.maxLinesPerSlide && (
          <span className="studio-meta-label">
            Max lines / slide: <span className="studio-mono">{target.maxLinesPerSlide}</span>
          </span>
        )}
      </div>

      <Textarea
        label="Lyrics (canonical lyrics.txt)"
        value={lyrics_text}
        onChange={(event) => setLyricsText(event.target.value)}
        rows={14}
        className="studio-quick-edit-textarea"
        data-testid="quick-edit-textarea"
        placeholder="[Verse 1]&#10;Line one&#10;Line two"
      />
    </Modal>
  );
}
