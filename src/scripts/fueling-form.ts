import { calculatePricePerLiterCents, deriveVolumeMl, parsePositiveDecimal } from '../lib/fuel'

const form = document.querySelector<HTMLFormElement>('[data-fueling-form]')
const totalCost = form?.querySelector<HTMLInputElement>('#total-cost')
const volume = form?.querySelector<HTMLInputElement>('#volume-liters')
const pricePerLiter = form?.querySelector<HTMLInputElement>('#price-per-liter')

if (totalCost && volume && pricePerLiter) {
	let lastMeasure: 'volume' | 'price' | null = null

	const read = (input: HTMLInputElement, scale: number) => parsePositiveDecimal(input.value, scale)
	const formatScaled = (value: number, scale: number, decimals: number) => {
		const whole = Math.floor(value / scale)
		const fraction = String(value % scale).padStart(decimals, '0')
		return `${whole}.${fraction}`
	}

	const updateVolume = () => {
		const total = read(totalCost, 100)
		const price = read(pricePerLiter, 100)
		if (total !== null && price !== null) {
			const volumeMl = deriveVolumeMl(total, price)
			if (volumeMl !== null) volume.value = formatScaled(volumeMl, 1000, 3)
		}
	}

	const updatePrice = () => {
		const total = read(totalCost, 100)
		const volumeMl = read(volume, 1000)
		if (total !== null && volumeMl !== null) {
			const price = calculatePricePerLiterCents(total, volumeMl)
			if (price !== null) pricePerLiter.value = formatScaled(price, 100, 2)
		}
	}

	totalCost.addEventListener('input', () => {
		if (lastMeasure === 'price') updateVolume()
		else if (volume.value) updatePrice()
		else updateVolume()
	})

	volume.addEventListener('input', () => {
		lastMeasure = 'volume'
		updatePrice()
	})

	pricePerLiter.addEventListener('input', () => {
		lastMeasure = 'price'
		updateVolume()
	})
}
