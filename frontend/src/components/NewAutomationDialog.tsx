import { useNavigate } from 'react-router'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { TEMPLATES } from '@/lib/templates'

/** Start blank (pick a Reel first) or from a template. */
export function NewAutomationDialog() {
  const navigate = useNavigate()
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button><Plus />New automation</Button>
      </DialogTrigger>
      <DialogContent title="New automation" description="Start from a template and adjust it, or start from one of your Reels." className="max-w-xl">
        <ul className="grid gap-2">
          {TEMPLATES.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => navigate(`/automations/new?template=${t.id}`)}
                className="w-full rounded-control border p-3 text-left hover:border-primary hover:bg-primary/5"
              >
                <span className="block font-medium">{t.title}</span>
                <span className="block text-sm text-muted-foreground">{t.description}</span>
              </button>
            </li>
          ))}
        </ul>
        <Button variant="outline" className="mt-4 w-full" onClick={() => navigate('/posts')}>
          Start from a Reel instead
        </Button>
      </DialogContent>
    </Dialog>
  )
}
