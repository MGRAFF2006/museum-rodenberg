import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

// Lazily loaded pages can take longer than the default second on a busy machine.
configure({ asyncUtilTimeout: 10000 });
