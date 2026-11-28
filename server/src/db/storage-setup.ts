import { ensureStorage } from '../platform/storage/storage';

ensureStorage()
  .then((created) => console.log(created ? 'Created the image bucket.' : 'The image bucket already exists.'))
  .catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
