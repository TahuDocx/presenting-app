/**
 * renderer/views/control/SongPropertiesModal -- Dark focus-trapped modal for editing song metadata (title, author, ccli, key, copyright, tags, maxLinesPerSlide) with immutable folder slug.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/* and control-store)
 * Invariant: Displays immutable folder slug read-only; commits pending tag input on Save; uses studio UI primitives only.
 */
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import IconX from '@tabler/icons-react/icons/IconX';
import { useEffect, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useControlStore } from '../../model/stores/control-store';
import { useSettingsStore } from '../../model/stores/settings-store';
import { Badge, Button, IconButton, Modal, NumberInput, TextInput } from '../ui';

function appendUniqueTags(existing: readonly string[], raw_input: string): string[] {
  const candidates = raw_input
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (candidates.length === 0) {
    return [...existing];
  }
  const next = [...existing];
  const seen = new Set(existing.map((tag) => tag.toLowerCase()));
  for (const candidate of candidates) {
    const key = candidate.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      next.push(candidate);
    }
  }
  return next;
}

/**
 * Render the Song Properties modal for editing `title / author / ccli / key / copyright / tags / maxLinesPerSlide`
 * while keeping the underlying disk folder `slug` immutable across title renames.
 */
export function SongPropertiesModal() {
  const target = useControlStore((s) => s.songPropertiesTarget);
  const closeSongPropertiesModal = useControlStore((s) => s.closeSongPropertiesModal);
  const updateSongProperties = useControlStore((s) => s.updateSongProperties);
  const default_max_lines = useSettingsStore((s) => s.library.maxLinesPerSlide);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [key_sig, setKeySig] = useState('');
  const [ccli, setCcli] = useState('');
  const [copyright, setCopyright] = useState('');
  const [max_lines, setMaxLines] = useState(default_max_lines);
  const [tags, setTags] = useState<string[]>([]);
  const [tag_draft, setTagDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!target) {
      return;
    }
    setTitle(target.title);
    setAuthor(target.author ?? '');
    setKeySig(target.key ?? '');
    setCcli(target.ccli ?? '');
    setCopyright(target.copyright ?? '');
    setMaxLines(target.maxLinesPerSlide ?? default_max_lines);
    setTags([...target.tags]);
    setTagDraft('');
    setSubmitting(false);
  }, [target, default_max_lines]);

  const can_submit = target !== null && title.trim().length > 0 && !submitting;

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
    if (!target || !can_submit) {
      return;
    }
    const final_tags = tag_draft.trim() ? appendUniqueTags(tags, tag_draft) : tags;
    setSubmitting(true);
    try {
      await updateSongProperties({
        slug: target.slug,
        title: title.trim(),
        author: author.trim() || undefined,
        key: key_sig.trim() || undefined,
        ccli: ccli.trim() || undefined,
        copyright: copyright.trim() || undefined,
        tags: final_tags,
        maxLinesPerSlide: max_lines
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={target !== null}
      onOpenChange={(next_open) => {
        if (!next_open) {
          closeSongPropertiesModal();
        }
      }}
      title="Song Properties"
      description="Edit song metadata and tags. The folder slug stays unchanged when renaming the title."
      footer={
        <>
          <Button size="sm" variant="secondary" onClick={closeSongPropertiesModal}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={!can_submit}
            onClick={() => void handleSubmit()}
          >
            Save Properties
          </Button>
        </>
      }
    >
      <div className="studio-props-form">
        <div className="studio-props-slug">
          <span className="studio-meta-label">Folder Slug</span>
          <Badge tone="neutral">
            <span className="studio-mono">{target?.slug ?? ''}</span>
          </Badge>
          <span className="studio-meta-label">Immutable across renames</span>
        </div>

        <div className="studio-import-top-row">
          <div className="studio-import-title-field">
            <TextInput
              label="Title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Song title"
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

        <TextInput
          label="Author"
          value={author}
          onChange={(event) => setAuthor(event.target.value)}
          placeholder="Writer or artist"
        />

        <div className="studio-props-row">
          <TextInput
            label="Key"
            value={key_sig}
            onChange={(event) => setKeySig(event.target.value)}
            placeholder="e.g. G"
          />
          <TextInput
            label="CCLI"
            value={ccli}
            onChange={(event) => setCcli(event.target.value)}
            placeholder="e.g. 22025"
          />
        </div>

        <TextInput
          label="Copyright"
          value={copyright}
          onChange={(event) => setCopyright(event.target.value)}
          placeholder="Public Domain or publisher notice"
        />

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
