/**
 * renderer/views/control/NewSongModal -- Dark focus-trapped modal for creating a new canonical song and immediately opening SongPropertiesModal.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, control-store, and settings-store)
 * Invariant: Prompts Title and Max lines per slide before writing songs/<slug>/; uses studio TextInput/NumberInput/Textarea/Modal only.
 */
import { useEffect, useState } from 'react';
import { useControlStore } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { Button, Modal, NumberInput, TextInput, Textarea } from '../ui';

/**
 * Render the New Song modal (`Title`, `Max lines per slide`, and optional starter lyrics)
 * that creates a canonical song on disk and transitions directly into `SongPropertiesModal`.
 */
export function NewSongModal() {
  const open = useControlStore((s) => s.newSongModalOpen);
  const closeNewSongModal = useControlStore((s) => s.closeNewSongModal);
  const createSong = useControlStore((s) => s.createSong);
  const default_max_lines = useSettingsStore((s) => s.library.maxLinesPerSlide);

  const [title, setTitle] = useState('');
  const [max_lines, setMaxLines] = useState(default_max_lines);
  const [lyrics_text, setLyricsText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setTitle('');
    setMaxLines(default_max_lines);
    setLyricsText('');
    setSubmitting(false);
  }, [open, default_max_lines]);

  const can_submit = title.trim().length > 0 && !submitting;

  const handleSubmit = async (): Promise<void> => {
    if (!can_submit) {
      return;
    }
    setSubmitting(true);
    try {
      await createSong({
        title: title.trim(),
        maxLinesPerSlide: max_lines,
        lyricsText: lyrics_text.trim() ? lyrics_text : undefined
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
          closeNewSongModal();
        }
      }}
      title="New Song"
      description="Create a song folder and set lines per slide, then configure song properties."
      footer={
        <>
          <Button size="sm" variant="secondary" onClick={closeNewSongModal}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={!can_submit}
            onClick={() => void handleSubmit()}
          >
            Create Song
          </Button>
        </>
      }
    >
      <div className="studio-import-form">
        <div className="studio-import-top-row">
          <div className="studio-import-title-field">
            <TextInput
              label="Title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Great Are You Lord"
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
          label="Initial lyrics (optional)"
          rows={5}
          value={lyrics_text}
          onChange={(event) => setLyricsText(event.target.value)}
          placeholder={'[Verse 1]\nYou give life, You are love'}
        />
      </div>
    </Modal>
  );
}
