// Shared by the manual launcher and both Playwright suites.
const sites = {
  tesco: {
    name: 'Tesco',
    url: 'https://www.tesco.com/shop/en-GB/products/290329100',
    sample: 'Bourbon creams',
    product: /bourbon/i,
    score: 4,
  },
  sainsburys: {
    name: "Sainsbury's",
    url: 'https://www.sainsburys.co.uk/groceries/product/coca-cola-original-taste-500ml',
    sample: 'Coca-Cola 500ml',
    product: /coca.cola/i,
    score: 4,
  },
  asda: {
    name: 'Asda',
    url: 'https://www.asda.com/groceries/product/951071',
    sample: 'Coca-Cola 500ml',
    product: /coca.cola/i,
    score: 4,
  },
  morrisons: {
    name: 'Morrisons',
    url: 'https://groceries.morrisons.com/products/coca-cola-original-taste-1-75l/112510988',
    sample: 'Coca-Cola 1.75L',
    product: /coca.cola/i,
    score: 4,
  },
  waitrose: {
    name: 'Waitrose',
    url: 'https://www.waitrose.com/ecom/products/essential-unsalted-butter/495389-70038-70039',
    sample: 'Essential unsalted butter',
    product: /unsalted butter/i,
    score: 2,
  },
  ocado: {
    name: 'Ocado',
    url: 'https://www.ocado.com/products/coca-cola-original-taste/228702011',
    sample: 'Coca-Cola 1.75L',
    product: /coca.cola/i,
    score: 4,
  },
};

if (typeof module !== 'undefined') module.exports = sites;
