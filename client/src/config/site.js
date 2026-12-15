export const site = {
  name: 'StockPilot',
  tagline: 'Inventory, point of sale and reporting for growing retail stores.',
  authQuote: 'Know what’s on the shelf, what’s selling, and what to reorder.',
  authImage: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1400&q=70',
  allowRegister: false,
  homeFor: (user) => (user?.role === 'admin' ? '/' : '/pos'),
  demoAccounts: [
    { label: 'Admin', email: 'admin@stockpilot.dev', password: 'Admin@12345' },
    { label: 'Staff', email: 'staff@stockpilot.dev', password: 'Staff@1234' },
  ],
};
