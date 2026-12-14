/**
 * renderer/views/control/NewPresentationModal -- Modal for creating a new multi-slide Presentation deck.
 * Layer: renderer/views/control  Rank: 5  (composes views/ui/* and control-store)
 * Invariant: Writes canonical presentations/<slug>/presentation.json via control-store.createPresentation.
 */
import IconPlus from '@tabler/icons-react/icons/IconPlus';
import IconTrash from '@tabler/icons-react/icons/IconTrash';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useControlStore } from '../../model/stores/control-store';
import { Button, IconButton, Modal, TextInput, Textarea } from '../ui';

interface DraftSlide {
  id: string;
  sectionLabel: string;
  title: string;
  body: string;
}

function makeEmptySlide(index: number): DraftSlide {
  return {
    id: `draft-${Date.now().toString(36)}-${index}`,
    sectionLabel: `Slide ${index}`,
    title: '',
    body: ''
  };
}

/**
 * Render the New Presentation creation modal (title, tags, collection, and initial slide list).
 */
export function NewPresentationModal() {
  const open = useControlStore((s) => s.newPresentationModalOpen);
  const closeNewPresentationModal = useControlStore((s) => s.closeNewPresentationModal);
  const createPresentation = useControlStore((s) => s.createPresentation);

  const [title, setTitle] = useState('');
  const [tags_raw, setTagsRaw] = useState('');
  const [collection, setCollection] = useState('');
  const [slides, setSlides] = useState<DraftSlide[]>(() => [makeEmptySlide(1)]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle('');
      setTagsRaw('');
      setCollection('');
      setSlides([makeEmptySlide(1)]);
      setSubmitting(false);
    }
  }, [open]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!title.trim() || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      const tags = tags_raw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const collections = collection.trim() ? [collection.trim()] : [];
      const non_empty_slides = slides
        .filter((s) => s.title.trim() || s.body.trim())
        .map((s) => ({
          sectionLabel: s.sectionLabel.trim() || undefined,
          title: s.title.trim() || undefined,
          body: s.body.trim() || undefined
        }));

      await createPresentation({
        title: title.trim(),
        tags,
        collections,
        ...(non_empty_slides.length > 0 ? { slides: non_empty_slides } : {})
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
          closeNewPresentationModal();
        }
      }}
      title="New Presentation"
      description="Create a sermon, announcement, or liturgy slide deck."
      footer={
        <>
          <Button size="sm" variant="secondary" onClick={closeNewPresentationModal}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant="primary"
            type="submit"
            form="studio-new-presentation-form"
            data-testid="new-presentation-submit"
            disabled={!title.trim() || submitting}
          >
            Create Presentation
          </Button>
        </>
      }
    >
      <form
        id="studio-new-presentation-form"
        className="studio-new-pres-form"
        onSubmit={(e) => void handleSubmit(e)}
      >
        <TextInput
          label="Presentation Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Sunday Sermon — John 3"
          autoFocus
        />

        <div className="studio-new-pres-meta-row">
          <TextInput
            label="Collection"
            value={collection}
            onChange={(e) => setCollection(e.target.value)}
            placeholder="e.g. Sermons"
          />
          <TextInput
            label="Tags (comma-separated)"
            value={tags_raw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="e.g. Sermon, Sunday AM"
          />
        </div>

        <div className="studio-new-pres-slides-header">
          <span className="studio-meta-label">Initial Slides</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSlides((prev) => [...prev, makeEmptySlide(prev.length + 1)])}
          >
            <IconPlus size={13} stroke={2} />
            Add Slide
          </Button>
        </div>

        <div className="studio-new-pres-slides-list">
          {slides.map((slide, idx) => (
            <div key={slide.id} className="studio-new-pres-slide-card">
              <div className="studio-new-pres-slide-head">
                <TextInput
                  aria-label={`Slide ${idx + 1} label`}
                  value={slide.sectionLabel}
                  onChange={(e) =>
                    setSlides((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, sectionLabel: e.target.value } : item
                      )
                    )
                  }
                  placeholder={`Slide ${idx + 1}`}
                />
                {slides.length > 1 && (
                  <IconButton
                    size="sm"
                    label={`Remove slide ${idx + 1}`}
                    icon={<IconTrash size={13} stroke={2} />}
                    onClick={() => setSlides((prev) => prev.filter((_, i) => i !== idx))}
                  />
                )}
              </div>
              <TextInput
                aria-label={`Slide ${idx + 1} heading`}
                value={slide.title}
                onChange={(e) =>
                  setSlides((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                  )
                }
                placeholder="Heading (optional)"
              />
              <Textarea
                aria-label={`Slide ${idx + 1} body`}
                value={slide.body}
                onChange={(e) =>
                  setSlides((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, body: e.target.value } : item))
                  )
                }
                placeholder="Slide body lines…"
                rows={2}
              />
            </div>
          ))}
        </div>
      </form>
    </Modal>
  );
}
