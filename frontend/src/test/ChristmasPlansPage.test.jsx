import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AppRoutes } from '../App.jsx';
import i18n from '../i18n.js';
import { ChristmasPlansPage } from '../pages/ChristmasPlansPage.jsx';
import { api } from '../services/api.js';

vi.mock('../services/api.js', () => ({
  api: {
    getPlans: vi.fn(), getProvinces: vi.fn(), getComarques: vi.fn(), getMunicipalities: vi.fn(), getCategories: vi.fn(),
  },
}));

const plan = {
  id: 7, kind: 'event', title: 'Pessebre vivent', start_date: '2026-12-20', end_date: '2026-12-20',
  permanent: false, free: true, municipality: 'Olesa', categories: [],
};
const WINTER = new Date('2026-12-11T12:00:00.000Z');
const SPRING = new Date('2027-03-15T12:00:00.000Z');

function Probe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
}

describe('Plans de Nadal page', () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    await i18n.changeLanguage('ca');
    api.getPlans.mockResolvedValue({ data: [plan], pagination: null });
    api.getProvinces.mockResolvedValue({ data: [] });
    api.getComarques.mockResolvedValue({ data: [] });
    api.getMunicipalities.mockResolvedValue({ data: [] });
    api.getCategories.mockResolvedValue({ data: [] });
  });
  afterEach(() => { vi.useRealTimers(); });

  it('asks the API for Christmas plans until 6 January and shows them', async () => {
    render(<MemoryRouter initialEntries={['/plans-de-nadal?municipality=Olesa']}><ChristmasPlansPage now={WINTER} /></MemoryRouter>);
    expect(await screen.findByRole('heading', { level: 1, name: 'Plans de Nadal' })).toBeInTheDocument();
    expect(await screen.findByText('Pessebre vivent')).toBeInTheDocument();
    expect(api.getPlans).toHaveBeenCalledWith(expect.objectContaining({
      theme: 'nadal', dateFrom: '2026-12-11', dateTo: '2027-01-06', municipality: 'Olesa', sort: 'date', lang: 'ca',
    }));
  });

  it('redirects to the full listing outside the season without calling the API', async () => {
    render(<MemoryRouter initialEntries={['/plans-de-nadal']}>
      <ChristmasPlansPage now={SPRING} /><Probe />
    </MemoryRouter>);
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/plans'));
    expect(api.getPlans).not.toHaveBeenCalled();
  });

  it('shows the home block and the menu link only during the season', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(WINTER);
    const { unmount } = render(<MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter>);
    expect(await screen.findByRole('link', { name: /Veure els plans de Nadal/ })).toHaveAttribute('href', '/plans-de-nadal');
    expect(screen.getByRole('link', { name: 'Nadal' })).toHaveAttribute('href', '/plans-de-nadal');
    unmount();

    vi.setSystemTime(SPRING);
    render(<MemoryRouter initialEntries={['/']}><AppRoutes /></MemoryRouter>);
    await screen.findAllByRole('link', { name: 'Avui' });
    expect(screen.queryByRole('link', { name: /Veure els plans de Nadal/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Nadal' })).not.toBeInTheDocument();
  });
});
