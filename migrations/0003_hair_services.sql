-- Retire only the starter services. Keep their IDs and names for past bookings.
UPDATE services SET active = 0
WHERE (id, name) IN (
  (1, 'Gel Manicure'), (2, 'Classic Manicure'), (3, 'Spa Pedicure'),
  (4, 'Polish Change'), (5, 'Nail Art Chat'), (6, 'Mani + Pedi Package')
);

INSERT INTO services (name, duration, price, category, color) VALUES
  ('Full hair dye', 90, 50, 'Hair', '#db2777'),
  ('Highlights', 120, 70, 'Hair', '#0d9488');
