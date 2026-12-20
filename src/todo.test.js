import { jest } from '@jest/globals';
import {
  createTask,
  toggleTask,
  addTask,
  removeTask,
  findTask,
  countActive,
  summarizeTasks,
  loadTasks,
  scheduleAutosave,
  filterActive,
  renameTask,
} from './todo.js';

describe('createTask', () => {
  test('создаёт активную задачу с переданным названием', () => {
    expect(createTask('Написать тесты')).toEqual({
      title: 'Написать тесты',
      done: false,
    });
  });

  test.each([
    ['пустая строка', ''],
    ['строка из пробелов', '   '],
    ['undefined', undefined],
    ['null', null],
    ['число', 123],
    ['объект', {}],
  ])('бросает ошибку при невалидном названии: %s', (_, invalidTitle) => {
    expect(() => createTask(invalidTitle)).toThrow('Название задачи обязательно');
  });
});

describe('toggleTask', () => {
  test('инвертирует done без мутации исходной задачи', () => {
    const original = { title: 'Задача 1', done: false };
    const toggled = toggleTask(original);

    expect(toggled).toEqual({ title: 'Задача 1', done: true });
    expect(original).toEqual({ title: 'Задача 1', done: false });
    expect(toggled).not.toBe(original);

    const toggledBack = toggleTask(toggled);
    expect(toggledBack).toEqual({ title: 'Задача 1', done: false });
  });
});

describe('addTask', () => {
  test('добавляет новую задачу и не мутирует исходный массив', () => {
    const original = [{ title: 'Первая', done: false }];
    const updated = addTask(original, 'Вторая');

    expect(updated).toEqual([
      { title: 'Первая', done: false },
      { title: 'Вторая', done: false },
    ]);
    expect(original).toEqual([{ title: 'Первая', done: false }]);
    expect(updated).not.toBe(original);
  });

  test('пробрасывает ошибку createTask при невалидном названии', () => {
    expect(() => addTask([], '')).toThrow('Название задачи обязательно');
  });
});

describe('removeTask', () => {
  test('удаляет задачу по названию без мутации исходного массива', () => {
    const original = [
      { title: 'Первая', done: false },
      { title: 'Вторая', done: true },
    ];
    const updated = removeTask(original, 'Первая');

    expect(updated).toEqual([{ title: 'Вторая', done: true }]);
    expect(original).toEqual([
      { title: 'Первая', done: false },
      { title: 'Вторая', done: true },
    ]);
    expect(updated).not.toBe(original);
  });
});

describe('findTask', () => {
  const tasks = [
    { title: 'Купить молоко', done: false },
    { title: 'Сдать проект', done: true },
  ];

  test('находит задачу по названию', () => {
    expect(findTask(tasks, 'Сдать проект')).toEqual({
      title: 'Сдать проект',
      done: true,
    });
  });

  test('возвращает undefined, если задача не найдена', () => {
    expect(findTask(tasks, 'Несуществующая')).toBeUndefined();
  });
});

describe('countActive', () => {
  test('считает количество невыполненных задач', () => {
    const tasks = [
      { title: 'A', done: false },
      { title: 'B', done: true },
      { title: 'C', done: false },
    ];

    expect(countActive(tasks)).toBe(2);
    expect(countActive([])).toBe(0);
  });
});

describe('summarizeTasks', () => {
  test('возвращает корректную сводку и соответствует снимку', () => {
    const tasks = [
      { title: 'Изучить Jest', done: true },
      { title: 'Настроить CI', done: false },
      { title: 'Оформить README', done: false },
    ];

    expect(summarizeTasks(tasks)).toMatchSnapshot();
  });
});

describe('loadTasks', () => {
  test('загружает названия через api и преобразует их в задачи', async () => {
    const api = {
      fetchTitles: jest.fn().mockResolvedValue(['Задача 1', 'Задача 2']),
    };

    const result = await loadTasks(api);

    expect(api.fetchTitles).toHaveBeenCalledTimes(1);
    expect(result).toEqual([
      { title: 'Задача 1', done: false },
      { title: 'Задача 2', done: false },
    ]);
  });

  test('пробрасывает ошибку сети', async () => {
    const api = {
      fetchTitles: jest.fn().mockRejectedValue(new Error('Network error')),
    };

    await expect(loadTasks(api)).rejects.toThrow('Network error');
    expect(api.fetchTitles).toHaveBeenCalledTimes(1);
  });
});

describe('scheduleAutosave', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('вызывает storage.save после задержки по умолчанию (1000 мс)', () => {
    const storage = { save: jest.fn() };
    const tasks = [{ title: 'Автосохранение', done: false }];

    const timerId = scheduleAutosave(storage, tasks);

    expect(timerId).toBeDefined();
    expect(storage.save).not.toHaveBeenCalled();

    jest.advanceTimersByTime(999);
    expect(storage.save).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(storage.save).toHaveBeenCalledTimes(1);
    expect(storage.save).toHaveBeenCalledWith(tasks);
  });

  test('вызывает storage.save с пользовательской задержкой', () => {
    const storage = { save: jest.fn() };
    const tasks = [{ title: 'Быстрое сохранение', done: true }];

    scheduleAutosave(storage, tasks, 500);

    jest.advanceTimersByTime(499);
    expect(storage.save).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(storage.save).toHaveBeenCalledTimes(1);
    expect(storage.save).toHaveBeenCalledWith(tasks);
  });
});

describe('filterActive', () => {
  test('возвращает только невыполненные задачи без мутации исходного массива', () => {
    const original = [
      { title: 'Активная', done: false },
      { title: 'Готовая', done: true },
    ];
    const active = filterActive(original);

    expect(active).toEqual([{ title: 'Активная', done: false }]);
    expect(original).toHaveLength(2);
    expect(active).not.toBe(original);
  });
});

describe('renameTask', () => {
  test('переименовывает задачу без мутации исходных данных', () => {
    const original = [
      { title: 'Старое имя', done: false },
      { title: 'Другая', done: true },
    ];
    const updated = renameTask(original, 'Старое имя', 'Новое имя');

    expect(updated).toEqual([
      { title: 'Новое имя', done: false },
      { title: 'Другая', done: true },
    ]);
    expect(original[0]).toEqual({ title: 'Старое имя', done: false });
    expect(updated[0]).not.toBe(original[0]);
  });

  test('бросает ошибку при невалидном новом названии', () => {
    const tasks = [{ title: 'Старое имя', done: false }];
    expect(() => renameTask(tasks, 'Старое имя', '   ')).toThrow(
      'Название задачи обязательно'
    );
  });
});