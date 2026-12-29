import { theme } from "../theme/theme.ts";

export function luathWordmark(): string {
	return theme.bold(theme.fg("text", "Luath Code"));
}
