import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { TensPlaHorizontalLogo } from '../assets/brand/TensPlaLogos.jsx';

describe('Tens pla? logo', () => {
  it('wears the Santa hat only when it is Christmas', () => {
    const on = render(<TensPlaHorizontalLogo christmas />);
    expect(on.queryByTestId('santa-hat')).toBeInTheDocument();
    on.unmount();
    const off = render(<TensPlaHorizontalLogo christmas={false} />);
    expect(off.queryByTestId('santa-hat')).not.toBeInTheDocument();
  });
});
