# Knowledge test data

Drop approved `.md` or `.txt` files into a category folder, then run:

```bash
npm run knowledge:upload
```

## Folder layout

| Folder | Use for |
| --- | --- |
| `product/` | Product facts, ingredients, usage — no performance claims |
| `opportunity/` | Business model overview — no income guarantees |
| `faq/` | Common prospect questions |
| `disclaimer/` | Required income, health, and results disclaimers |
| `rebuttal/` | Approved objection-handling scripts |

Re-running `knowledge:upload` updates docs with the same relative path (`source` field).

To re-embed existing docs without re-uploading:

```bash
npm run knowledge:sync
```
