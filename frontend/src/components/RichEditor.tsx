import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Italic,
  Underline,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Link2,
  Quote,
  Code,
  SquareCode,
  Undo2,
  Redo2,
  type LucideIcon,
} from 'lucide-react';
import type { Note } from '../api/notes';
import { cleanHtml, validLink } from '../richText';

const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: {
      openOnClick: false,
      autolink: false,
      linkOnPaste: false,
      isAllowedUri: validLink,
      HTMLAttributes: { target: null, rel: null, class: null },
    },
    strike: false,
    horizontalRule: false,
    trailingNode: false,
  }),
];

function initialContent(note?: Note) {
  if (note?.format === 'html') return cleanHtml(note.content);
  // ProseMirror text nodes preserve literal markup from older notes.
  return {
    type: 'doc',
    content: (note?.content ?? '').split(/\r?\n/).map((line) => ({
      type: 'paragraph',
      content: line ? [{ type: 'text', text: line }] : [],
    })),
  };
}

function LinkControl({ editor }: { editor: Editor }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [href, setHref] = useState('');
  const [invalid, setInvalid] = useState(false);
  const linked = editor.isActive('link');
  function close() {
    dialog.current?.close();
    editor.commands.focus();
  }
  function apply() {
    const target = href.trim();
    if (!validLink(target)) return setInvalid(true);
    const chain = editor.chain().focus();
    if (!linked && editor.state.selection.empty) {
      chain
        .insertContent({
          type: 'text',
          text: target,
          marks: [{ type: 'link', attrs: { href: target } }],
        })
        .run();
    } else chain.extendMarkRange('link').setLink({ href: target }).run();
    close();
  }
  return (
    <>
      <button
        type="button"
        title="Link"
        aria-label="Link"
        aria-pressed={linked}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setHref(editor.getAttributes('link').href ?? '');
          setInvalid(false);
          dialog.current?.showModal();
        }}
      >
        <Link2 size={18} />
      </button>
      <dialog className="link-dialog" aria-labelledby="link-title" ref={dialog}>
        <h2 id="link-title">{linked ? 'Edit link' : 'Add link'}</h2>
        <label htmlFor="link-address">Web or email address</label>
        <input
          id="link-address"
          type="text"
          placeholder="https://example.com"
          value={href}
          aria-invalid={invalid}
          onChange={(e) => {
            setHref(e.target.value);
            setInvalid(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              apply();
            }
          }}
        />
        {invalid && (
          <p role="alert" className="write-error">
            Enter a valid address starting with https://, http:// or mailto:
          </p>
        )}
        <div className="writing-actions">
          {linked && (
            <button
              type="button"
              onClick={() => {
                editor.chain().focus().extendMarkRange('link').unsetLink().run();
                close();
              }}
            >
              Remove link
            </button>
          )}
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="button" className="primary" onClick={apply}>
            Apply
          </button>
        </div>
      </dialog>
    </>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  function tool(
    label: string,
    Icon: LucideIcon,
    run: () => void,
    active?: boolean,
    disabled = false,
  ) {
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-pressed={active}
        disabled={disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={run}
      >
        <Icon size={18} />
      </button>
    );
  }
  const chain = () => editor.chain().focus();
  return (
    <div role="group" className="format-bar" aria-label="Text formatting">
      <div>
        {tool('Bold', Bold, () => chain().toggleBold().run(), editor.isActive('bold'))}
        {tool('Italic', Italic, () => chain().toggleItalic().run(), editor.isActive('italic'))}
        {tool(
          'Underline',
          Underline,
          () => chain().toggleUnderline().run(),
          editor.isActive('underline'),
        )}
      </div>
      <div>
        {tool(
          'Heading 1',
          Heading1,
          () => chain().toggleHeading({ level: 1 }).run(),
          editor.isActive('heading', { level: 1 }),
        )}
        {tool(
          'Heading 2',
          Heading2,
          () => chain().toggleHeading({ level: 2 }).run(),
          editor.isActive('heading', { level: 2 }),
        )}
        {tool(
          'Heading 3',
          Heading3,
          () => chain().toggleHeading({ level: 3 }).run(),
          editor.isActive('heading', { level: 3 }),
        )}
      </div>
      <div>
        {tool(
          'Bullet list',
          List,
          () => chain().toggleBulletList().run(),
          editor.isActive('bulletList'),
        )}
        {tool(
          'Numbered list',
          ListOrdered,
          () => chain().toggleOrderedList().run(),
          editor.isActive('orderedList'),
        )}
        <LinkControl editor={editor} />
      </div>
      <div>
        {tool(
          'Quote',
          Quote,
          () => chain().toggleBlockquote().run(),
          editor.isActive('blockquote'),
        )}
        {tool('Inline code', Code, () => chain().toggleCode().run(), editor.isActive('code'))}
        {tool(
          'Code block',
          SquareCode,
          () => chain().toggleCodeBlock().run(),
          editor.isActive('codeBlock'),
        )}
      </div>
      <div>
        {tool('Undo', Undo2, () => chain().undo().run(), undefined, !editor.can().undo())}
        {tool('Redo', Redo2, () => chain().redo().run(), undefined, !editor.can().redo())}
      </div>
    </div>
  );
}

const templates = {
  idea: () => '<h2>The idea</h2><p></p><h2>Why it matters</h2><p></p><h2>First step</h2><p></p>',
  journal: () =>
    '<h2>' +
    new Date().toLocaleDateString('en-US', { dateStyle: 'long' }) +
    '</h2><p></p><h3>Today I noticed</h3><p></p><h3>I’m grateful for</h3><p></p>',
  meeting: () =>
    '<h2>Agenda</h2><p></p><h2>Decisions</h2><p></p><h2>Action items</h2><ul><li><p></p></li></ul>',
};
interface Props {
  kind: Note['kind'];
  note?: Note;
  disabled: boolean;
  onChange: (html: string | undefined) => void;
}
export default function RichEditor({ kind, note, disabled, onChange }: Props) {
  const [initial] = useState(() => initialContent(note));
  const initialHtml = useRef('');
  const editor = useEditor({
    extensions,
    // Create the editor after the lazy-loaded component has mounted.
    immediatelyRender: false,
    content: initial,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        class: 'rich-content',
        role: 'textbox',
        'aria-label': 'Note content',
        'aria-multiline': 'true',
        dir: 'auto',
      },
      transformPastedHTML: cleanHtml,
    },
    onUpdate: ({ editor, transaction }) => {
      if (!transaction.docChanged) return;
      const html = editor.getHTML();
      onChange(html === initialHtml.current ? undefined : editor.isEmpty ? '' : html);
    },
  });
  useEffect(() => {
    if (editor) initialHtml.current = editor.getHTML();
  }, [editor]);
  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [editor, disabled]);
  if (!editor) return <p role="status">Opening editor…</p>;
  return (
    <>
      {kind !== 'text' && kind !== 'checklist' && (
        <button
          type="button"
          className="insert-template"
          disabled={disabled}
          onClick={() => editor.chain().focus('end').insertContent(templates[kind]()).run()}
        >
          <span aria-hidden="true">+</span> Insert {kind} template
        </button>
      )}
      <fieldset className="editor-controls" disabled={disabled}>
        <Toolbar editor={editor} />
      </fieldset>
      <EditorContent
        editor={editor}
        className={editor.isEmpty ? 'editor-body is-empty' : 'editor-body'}
      />
    </>
  );
}
