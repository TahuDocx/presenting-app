/**
 * renderer/views/control/NewSongModal -- Unified focus-trapped modal for creating or pasting/dropping a song with lyrics and details in a single step.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/*, shared/lyrics, model/data/songs, control-store, and settings-store)
 * Invariant: Single-prompt song creation (lyrics + maxLinesPerSlide + author/key/ccli/copyright/tags); never chains a second modal; uses studio UI primitives only.
 */
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import IconX from '@tabler/icons-react/icons/IconX';
import { useEffect, useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { parseLyricsText } from '../../../shared/lyrics';
import { appendUniqueTags } from '../../model/data/songs';
import { useControlStore } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { Badge, Button, Divider, IconButton, Modal, NumberInput, TextInput, Textarea } from '../ui';

/**
 * Render the unified New Song modal combining title, `maxLinesPerSlide`, lyrics paste/drop preview,
 * and song metadata (`author`, `key`, `ccli`, `copyright`, `tags`) in one window.
 */
export function NewSongModal() {
  const open = useControlStore((s) => s.newSongModalOpen);
  const draft = useControlStore((s) => s.newSongDraft);
  const closeNewSongModal = useControlStore((s) => s.closeNewSongModal);
  const createSong = useControlStore((s) => s.createSong);
  const default_max_lines = useSettingsStore((s) => s.library.maxLinesPerSlide);

  const [title, setTitle] = useState('');
  const [max_lines, setMaxLines] = useState(default_max_lines);
  const [lyrics_text, setLyricsText] = useState('');
  const [author, setAuthor] = useState('');
  const [key_sig, setKeySig] = useState('');
  const [ccli, setCcli] = useState('');
  const [copyright, setCopyright] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tag_draft, setTagDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setTitle(draft?.titleFallback ?? '');
    setMaxLines(default_max_lines);
    setLyricsText(draft?.lyricsText ?? '');
    setAuthor('');
    setKeySig('');
    setCcli('');
    setCopyright('');
    setTags([]);
    setTagDraft('');
    setSubmitting(false);
  }, [open, draft, default_max_lines]);

  const parsed_preview = useMemo(() => {
    if (!lyrics_text.trim()) {
      return null;
    }
    return parseLyricsText(lyrics_text, {
      maxLinesPerSlide: max_lines,
      titleFallback: title.trim() || undefined
    });
  }, [lyrics_text, max_lines, title]);

  const preview_summary = useMemo(() => {
    if (!parsed_preview) {
      return { sections: 0, slides: 0 };
    }
    const slide_count = parsed_preview.sections.reduce((acc, sec) => acc + sec.slides.length, 0);
    return { sections: parsed_preview.sections.length, slides: slide_count };
  }, [parsed_preview]);

  const can_submit = (title.trim().length > 0 || lyrics_text.trim().length > 0) && !submitting;

  const commitDraftTag = (): void => {
    if (!tag_draft.trim()) {
      return;
    }
    setTags((prev) => appendUniqueTags(prev, tag_draft));
    setTagDraft('');
  };

  const handleTagKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitDraftTag();
    }
  };

  const handleRemoveTag = (tag_to_remove: string): void => {
    setTags((prev) => prev.filter((item) => item !== tag_to_remove));
  };

  const handleSubmit = async (): Promise<void> => {
    if (!can_submit) {
      return;
    }
    const final_tags = tag_draft.trim() ? appendUniqueTags(tags, tag_draft) : tags;
    setSubmitting(true);
    try {
      await createSong({
        title: title.trim() || undefined,
        maxLinesPerSlide: max_lines,
        lyricsText: lyrics_text.trim() ? lyrics_text : undefined,
        author: author.trim() || undefined,
        key: key_sig.trim() || undefined,
        ccli: ccli.trim() || undefined,
        copyright: copyright.trim() || undefined,
        tags: final_tags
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
      className="studio-new-song-modal"
      title="New Song"
      description="Enter or paste lyrics (or drop a .txt file) and fill in optional song details."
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
              placeholder={
                parsed_preview?.title
                  ? `Auto: ${parsed_preview.title}`
                  : 'e.g. Great Are You Lord'
              }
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
          rows={6}
          value={lyrics_text}
          onChange={(event) => setLyricsText(event.target.value)}
          placeholder={
            'Title: Amazing Grace\nAuthor: John Newton\nKey: G\n\n[Verse 1]\n[G]Amazing grace...'
          }
        />

        <div className="studio-import-preview-meta">
          <Badge tone={preview_summary.slides > 0 ? 'accent' : 'neutral'}>
            {`${preview_summary.sections} sections · ${preview_summary.slides} slides`}
          </Badge>
          <span className="studio-meta-label">
            Inline [Chords] &amp; @note/@dwell directives strip cleanly from audience output.
          </span>
        </div>

        <Divider />

        <div className="studio-props-row studio-props-row--author-key">
          <TextInput
            label="Author"
            value={author}
            onChange={(event) => setAuthor(event.target.value)}
            placeholder={
              parsed_preview?.author ? `Auto: ${parsed_preview.author}` : 'Writer or artist'
            }
          />
          <TextInput
            label="Key"
            value={key_sig}
            onChange={(event) => setKeySig(event.target.value)}
            placeholder={parsed_preview?.key ? `Auto: ${parsed_preview.key}` : 'e.g. G'}
          />
        </div>

        <div className="studio-props-row studio-props-row--ccli-copy">
          <TextInput
            label="CCLI"
            value={ccli}
            onChange={(event) => setCcli(event.target.value)}
            placeholder={parsed_preview?.ccli ? `Auto: ${parsed_preview.ccli}` : 'e.g. 22025'}
          />
          <TextInput
            label="Copyright"
            value={copyright}
            onChange={(event) => setCopyright(event.target.value)}
            placeholder={
              parsed_preview?.copyright
                ? `Auto: ${parsed_preview.copyright}`
                : 'Public Domain or publisher notice'
            }
          />
        </div>

        <div className="studio-props-tags">
          <div className="studio-tag-input-row">
            <div className="studio-import-title-field">
              <TextInput
                label="Add tag"
                value={tag_draft}
                onChange={(event) => setTagDraft(event.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="Type a tag and press Enter"
              />
            </div>
            <IconButton
              size="sm"
              label="Add Tag"
              onClick={commitDraftTag}
              disabled={!tag_draft.trim()}
              icon={<IconPlus size={14} stroke={2} />}
            />
          </div>

          {tags.length > 0 && (
            <div className="studio-tag-list">
              {tags.map((tag) => (
                <Badge key={tag} tone="neutral">
                  <span className="studio-tag-pill">
                    <span>{tag}</span>
                    <IconButton
                      size="sm"
                      className="studio-tag-remove"
                      label={`Remove tag ${tag}`}
                      icon={<IconX size={11} stroke={2.5} />}
                      onClick={() => handleRemoveTag(tag)}
                    />
                  </span>
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
