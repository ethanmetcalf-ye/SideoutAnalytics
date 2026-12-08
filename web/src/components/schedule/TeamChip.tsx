import type { GameTeam } from '../../api/types'
import { chipTextColor } from '../../lib/colors'

export function TeamChip({ team }: { team: GameTeam }) {
  const style = team.color
    ? { backgroundColor: team.color, color: chipTextColor(team.color) }
    : undefined

  return (
    <span
      style={style}
      className="inline-grid h-5 min-w-10 shrink-0 place-items-center rounded-[2px] bg-inverse px-1 font-mono text-[10px] font-semibold text-[#ffffff]"
    >
      {team.short_name}
    </span>
  )
}
