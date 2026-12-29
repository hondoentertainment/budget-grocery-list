// Keywords are singular. The longest phrase wins, then the last word in the
// name ("tomato soup" is soup), so listing plain ingredients here is safe.
export const CATEGORIES = {
  PRODUCE: { label: 'Produce', icon: '🥦', keywords: ['apple', 'avocado', 'banana', 'basil', 'berry', 'blueberry', 'strawberry', 'raspberry', 'bell pepper', 'broccoli', 'cabbage', 'carrot', 'cauliflower', 'celery', 'cilantro', 'corn', 'cucumber', 'fruit', 'garlic', 'ginger', 'grape', 'herb', 'kale', 'lemon', 'lettuce', 'lime', 'mango', 'melon', 'mushroom', 'onion', 'orange', 'parsley', 'peach', 'pear', 'pepper', 'pineapple', 'potato', 'salad', 'scallion', 'shallot', 'spinach', 'squash', 'tomato', 'vegetable', 'veggie', 'zucchini'] },
  DAIRY: { label: 'Dairy & Eggs', icon: '🥛', keywords: ['butter', 'cheddar', 'cheese', 'cottage cheese', 'cream', 'egg', 'milk', 'mozzarella', 'parmesan', 'sour cream', 'yogurt'] },
  MEAT: { label: 'Meat & Seafood', icon: '🥩', keywords: ['bacon', 'beef', 'chicken', 'cod', 'fish', 'ham', 'lamb', 'meat', 'pork', 'salmon', 'sausage', 'shrimp', 'steak', 'tilapia', 'turkey'] },
  FROZEN: { label: 'Frozen', icon: '❄️', keywords: ['frozen', 'ice cream', 'nugget', 'pizza', 'popsicle', 'waffle'] },
  PANTRY: { label: 'Pantry', icon: '🥫', keywords: ['bagel', 'baking powder', 'baking soda', 'bean', 'black pepper', 'bread', 'broth', 'bun', 'canned', 'cereal', 'coconut milk', 'flour', 'honey', 'jam', 'ketchup', 'lentil', 'mayo', 'mustard', 'noodle', 'oat', 'oatmeal', 'oil', 'olive', 'pasta', 'peanut butter', 'almond butter', 'rice', 'salsa', 'salt', 'sauce', 'soup', 'spaghetti', 'spice', 'stock', 'sugar', 'syrup', 'tomato paste', 'tortilla', 'tuna', 'vinegar', 'yeast'] },
  SNACKS: { label: 'Snacks & Drinks', icon: '🍿', keywords: ['almond', 'beer', 'candy', 'chip', 'chocolate', 'coffee', 'cookie', 'cracker', 'granola bar', 'juice', 'nut', 'peanut', 'popcorn', 'pretzel', 'seltzer', 'snack', 'soda', 'tea', 'water', 'wine'] },
  HOUSEHOLD: { label: 'Household', icon: '🧼', keywords: ['bag', 'battery', 'bleach', 'cleaner', 'detergent', 'diaper', 'foil', 'napkin', 'paper', 'shampoo', 'soap', 'sponge', 'tissue', 'toothpaste', 'towel', 'wipe'] },
  OTHER: { label: 'Other', icon: '📦', keywords: [] },
}

export const STAPLES = [
  { name: 'Milk', icon: '🥛' },
  { name: 'Eggs', icon: '🥚' },
  { name: 'Bread', icon: '🍞' },
  { name: 'Bananas', icon: '🍌' },
  { name: 'Coffee', icon: '☕' },
]

export const LIST_FILTER = {
  ALL: 'all',
  TO_BUY: 'to_buy',
  PANTRY: 'pantry',
  GOT: 'got',
}

export const RETAILERS = [
  { id: 'amazon', label: 'Amazon', url: (q) => `https://www.amazon.com/s?k=${q}&s=price-asc-rank` },
  { id: 'walmart', label: 'Walmart', url: (q) => `https://www.walmart.com/search?q=${q}&sort=price_low` },
  { id: 'target', label: 'Target', url: (q) => `https://www.target.com/s?searchTerm=${q}&sortBy=PriceLow` },
]
