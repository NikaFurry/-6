const TelegramBot = require('node-telegram-bot-api');
require('dotenv').config();

const mysql = require('mysql2');

const db = mysql.createConnection({
    host: "localhost",
    user: "root",        
    password: "",          
    database: "ChatBotTests",
    port: 3306
});

db.connect((err) => {
    if (err) {
        console.error("Ошибка подключения к MySQL:", err.message);
        return;
    }
    console.log("Успешное подключение к MySQL");
});

if (!process.env.BOT_TOKEN) {
    console.error('ОШИБКА: BOT_TOKEN не найден в .env файле');
    console.log('Создайте файл .env со строкой:');
    console.log('BOT_TOKEN=ваш_токен_от_BotFather');
    process.exit(1);
}

const bot = new TelegramBot(process.env.BOT_TOKEN, { 
    polling: true 
});

function getRandomItem() {
    return new Promise((resolve, reject) => {
        db.query("SELECT id FROM Items", (err, results) => {
            if (err) {
                reject(err);
                return;
            }
            
            if (results.length === 0) {
                resolve(null);
                return;
            }
            
            const randomItem = results[Math.floor(Math.random() * results.length)];
            
            db.query("SELECT * FROM Items WHERE id = ?", [randomItem.id], (err, itemResults) => {
                if (err) {
                    reject(err);
                    return;
                }
                
                if (itemResults.length === 0) {
                    resolve(null);
                } else {
                    resolve(itemResults[0]);
                }
            });
        });
    });
}

function deleteItem(itemId) {
    return new Promise((resolve, reject) => {
        db.query("SELECT id FROM Items WHERE id = ?", [itemId], (err, results) => {
            if (err) {
                reject(err);
                return;
            }
            
            if (results.length === 0) {
                resolve({ success: false, message: `Ошибка: Предмет с ID ${itemId} не существует` });
                return;
            }

            db.query("DELETE FROM Items WHERE id = ?", [itemId], (err, deleteResult) => {
                if (err) {
                    reject(err);
                    return;
                }
                
                resolve({ success: true, message: `Удачно: Предмет с ID ${itemId} удален` });
            });
        });
    });
}

function getItemById(itemId) {
    return new Promise((resolve, reject) => {
        db.query("SELECT * FROM Items WHERE id = ?", [itemId], (err, results) => {
            if (err) {
                reject(err);
                return;
            }
            
            if (results.length === 0) {
                resolve(null);
            } else {
                resolve(results[0]);
            }
        });
    });
}

function getAllItems() {
    return new Promise((resolve, reject) => {
        db.query("SELECT * FROM Items ORDER BY id", (err, results) => {
            if (err) {
                reject(err);
                return;
            }
            resolve(results);
        });
    });
}

bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    const firstName = msg.from.first_name;

    console.log(`Пользователь ${firstName} запустил бота`);

    const welcomeMessage = 
        `<b>Привет, ${firstName}!</b>\n\n` +
        `Я — OctagonTestBot с интеграцией MySQL базы данных.\n\n` +
        `Используй команду <code>/help</code> чтобы увидеть список доступных команд.`;

    bot.sendMessage(chatId, welcomeMessage, { 
        parse_mode: 'HTML',
        reply_markup: {
            keyboard: [
                ['/help', '/info'],
                ['/avtor', '/octagon'],
                ['Команды БД']
            ],
            resize_keyboard: true,
            one_time_keyboard: false
        }
    });
});

bot.onText(/\/help/, (msg) => {
    const chatId = msg.chat.id;

    const helpMessage = 
        '<b>СПИСОК ДОСТУПНЫХ КОМАНД:</b>\n\n' +
        '<b>Основные команды:</b>\n' +
        '<code>/start</code> - Начать работу с ботом\n' +
        '<code>/help</code> - Показать этот список команд\n' +
        '<code>/avtor</code> - Информация об авторе бота\n' +
        '<code>/info</code> - Информация о боте\n' +
        '<code>/octagon</code> - Перейти на сайт Октагона\n\n' +
        '<b>Команды для работы с БД:</b>\n' +
        '<code>/randomItem</code> - Получить случайный предмет\n' +
        '<code>/deleteItem [ID]</code> - Удалить предмет по ID\n' +
        '<code>/getItemById [ID]</code> - Получить предмет по ID\n' +
        '<code>/showAll</code> - Показать все предметы\n' +
        '<code>/addItem [название] [описание]</code> - Добавить новый предмет\n\n' +
        'Выбери команду из меню ниже:';

    bot.sendMessage(chatId, helpMessage, { 
        parse_mode: 'HTML',
        reply_markup: {
            inline_keyboard: [
                [
                    { text: 'Автор', callback_data: 'author_btn' },
                    { text: 'О боте', callback_data: 'info_btn' }
                ],
                [
                    { text: 'Сайт Октагона', url: 'https://octagon-students.ru/' }
                ],
                [
                    { text: 'Случайный предмет', callback_data: 'random_item_btn' },
                    { text: 'Все предметы', callback_data: 'show_all_btn' }
                ]
            ]
        }
    });
});

bot.onText(/\/randomItem/, async (msg) => {
    const chatId = msg.chat.id;
    
    try {
        const item = await getRandomItem();
        
        if (item) {

            const message = `<b>СЛУЧАЙНЫЙ ПРЕДМЕТ:</b>\n\n` +
                          `<code>(${item.id}) - ${item.name}: ${item.desc}</code>\n\n` +
                          `<i>Формат: (ID) - NAME: DESC</i>`;
            
            bot.sendMessage(chatId, message, { 
                parse_mode: 'HTML',
                reply_markup: {
                    inline_keyboard: [
                        [
                            { text: 'Найти по ID', callback_data: 'get_by_id_menu' },
                            { text: 'Удалить', callback_data: 'delete_menu' }
                        ]
                    ]
                }
            });
        } else {
            bot.sendMessage(chatId, 'База данных пуста. Используйте /addItem чтобы добавить предметы.');
        }
    } catch (error) {
        console.error('Ошибка при получении случайного предмета:', error);
        bot.sendMessage(chatId, 'Произошла ошибка при получении случайного предмета.');
    }
});

bot.onText(/\/deleteItem/, (msg) => {
    const chatId = msg.chat.id;
    
    const instructionMessage = 
        `<b>УДАЛЕНИЕ ПРЕДМЕТА ПО ID</b>\n\n` +
        `<b>Использование:</b>\n` +
        `<code>/deleteItem [ID]</code>\n\n` +
        `<b>Пример:</b>\n` +
        `<code>/deleteItem 1</code>\n\n` +
        `Сначала используйте <code>/showAll</code> чтобы увидеть ID предметов.`;
    
    bot.sendMessage(chatId, instructionMessage, { 
        parse_mode: 'HTML',
        reply_markup: {
            inline_keyboard: [
                [
                    { text: 'Показать все предметы', callback_data: 'show_all_btn' }
                ]
            ]
        }
    });
});

bot.onText(/\/deleteItem (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const itemId = parseInt(match[1]);
    
    if (isNaN(itemId) || itemId <= 0) {
        return bot.sendMessage(chatId, 'Ошибка: ID должен быть положительным числом.');
    }
    
    try {
        const result = await deleteItem(itemId);
        bot.sendMessage(chatId, result.message);
    } catch (error) {
        console.error('Ошибка при удалении предмета:', error);
        bot.sendMessage(chatId, 'Произошла ошибка при удалении предмета.');
    }
});

bot.onText(/\/getItemById/, (msg) => {
    const chatId = msg.chat.id;

    const instructionMessage = 
        `<b>ПОИСК ПРЕДМЕТА ПО ID</b>\n\n` +
        `<b>Использование:</b>\n` +
        `<code>/getItemById [ID]</code>\n\n` +
        `<b>Пример:</b>\n` +
        `<code>/getItemById 1</code>\n\n` +
        `Сначала используйте <code>/showAll</code> чтобы увидеть ID предметов.`;
    
    bot.sendMessage(chatId, instructionMessage, { 
        parse_mode: 'HTML',
        reply_markup: {
            inline_keyboard: [
                [
                    { text: 'Показать все предметы', callback_data: 'show_all_btn' }
                ]
            ]
        }
    });
});

bot.onText(/\/getItemById (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const itemId = parseInt(match[1]);
    
    if (isNaN(itemId) || itemId <= 0) {
        return bot.sendMessage(chatId, 'Ошибка: ID должен быть положительным числом.');
    }
    
    try {
        const item = await getItemById(itemId);
        
        if (item) {
            const message = `<b>ПРЕДМЕТ ПО ID ${itemId}:</b>\n\n` +
                          `<code>(${item.id}) - ${item.name}: ${item.desc}</code>\n\n` +
                          `<i>Формат: (ID) - NAME: DESC</i>`;
            
            bot.sendMessage(chatId, message, { parse_mode: 'HTML' });
        } else {
            bot.sendMessage(chatId, `Ошибка: Предмет с ID ${itemId} не найден.`);
        }
    } catch (error) {
        console.error('Ошибка при получении предмета по ID:', error);
        bot.sendMessage(chatId, 'Произошла ошибка при получении предмета.');
    }
});

bot.onText(/\/showAll/, async (msg) => {
    const chatId = msg.chat.id;
    
    try {
        const items = await getAllItems();
        
        if (items.length === 0) {
            return bot.sendMessage(chatId, 'База данных пуста. Используйте /addItem чтобы добавить предметы.');
        }
        
        let message = `<b>ВСЕ ПРЕДМЕТЫ (${items.length}):</b>\n\n`;

        items.forEach(item => {
            message += `<b>${item.id}.</b> ${item.name}\n`;
            message += `<i>Описание:</i> ${item.desc}\n\n`;
        });
        
        message += `<i>Используйте ID из списка для команд:\n` +
                  `<code>/getItemById [ID]</code> - найти предмет\n` +
                  `<code>/deleteItem [ID]</code> - удалить предмет</i>`;

        if (message.length > 4000) {
            const chunks = message.match(/[\s\S]{1,4000}/g);
            for (let i = 0; i < chunks.length; i++) {
                await bot.sendMessage(chatId, chunks[i], { parse_mode: 'HTML' });
                if (i < chunks.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, 500));
                }
            }
        } else {
            bot.sendMessage(chatId, message, { parse_mode: 'HTML' });
        }
    } catch (error) {
        console.error('Ошибка при получении всех предметов:', error);
        bot.sendMessage(chatId, 'Произошла ошибка при получении списка предметов.');
    }
});


bot.onText(/\/addItem/, (msg) => {
    const chatId = msg.chat.id;
    
    const instructionMessage = 
        `<b>➕ ДОБАВЛЕНИЕ НОВОГО ПРЕДМЕТА</b>\n\n` +
        `<b>Использование:</b>\n` +
        `<code>/addItem [название] [описание]</code>\n\n` +
        `<b>Пример:</b>\n` +
        `<code>/addItem Посох Волшебный посох мага</code>`;
    
    bot.sendMessage(chatId, instructionMessage, { parse_mode: 'HTML' });
});

bot.onText(/\/addItem (.+)/, (msg, match) => {
    const chatId = msg.chat.id;
    const args = match[1].split(' ');
    
    if (args.length < 2) {
        return bot.sendMessage(chatId, 
            'Ошибка: недостаточно аргументов.\n' +
            'Использование: /addItem [название] [описание]'
        );
    }
    
    const name = args[0];
    const desc = args.slice(1).join(' ');
    
    if (name.length > 255) {
        return bot.sendMessage(chatId, 'Ошибка: Название слишком длинное (макс. 255 символов).');
    }
    
    const insertQuery = "INSERT INTO Items (name, `desc`) VALUES (?, ?)";
    
    db.query(insertQuery, [name, desc], (err, result) => {
        if (err) {
            console.error('Ошибка при добавлении предмета:', err);
            return bot.sendMessage(chatId, 'Произошла ошибка при добавлении предмета.');
        }
        
        const successMessage = `Предмет успешно добавлен!\n\n` +
                              `<b>ID:</b> ${result.insertId}\n` +
                              `<b>Название:</b> ${name}\n` +
                              `<b>Описание:</b> ${desc}\n\n` +
                              `Используйте <code>/showAll</code> чтобы увидеть все предметы.`;
        
        bot.sendMessage(chatId, successMessage, { parse_mode: 'HTML' });
    });
});

bot.onText(/\/avtor/, (msg) => {
    const chatId = msg.chat.id;
    
    const authorMessage = 
        '<b>АВТОР БОТА:</b>\n\n' +
        '<b>ФИО:</b> Малюжанцева Вероника Владимировна\n\n' +
        '<i>Бот создан в учебных целях для демонстрации работы Telegram Bot API и интеграции с MySQL</i>';
    
    bot.sendMessage(chatId, authorMessage, { 
        parse_mode: 'HTML'
    });
});

bot.onText(/\/info/, (msg) => {
    const chatId = msg.chat.id;
    
    const infoMessage = 
        '<b>ИНФОРМАЦИЯ О БОТЕ:</b>\n\n' +
        '<b>Имя бота:</b> OctagonTestBot с MySQL\n' +
        '<b>Дата создания:</b> ' + new Date().toLocaleDateString('ru-RU') + '\n' +
        '<b>Цель создания:</b> Тест работоспособности и демонстрация интеграции с БД\n\n' +
        '<b>Технологии:</b>\n' +
        '• Node.js\n' +
        '• MySQL\n' +
        '• node-telegram-bot-api\n\n' +
        '<i>Бот создан в рамках учебного задания</i>';
    
    bot.sendMessage(chatId, infoMessage, { 
        parse_mode: 'HTML'
    });
});

bot.onText(/\/octagon/, (msg) => {
    const chatId = msg.chat.id;
    
    const octagonMessage = 
        '<b>САЙТ КОМПАНИИ "ОКТАГОН"</b>\n\n' +
        'Официальный сайт для студентов:\n' +
        '<a href="https://octagon-students.ru/">octagon-students.ru</a>\n\n' +
        'Нажми на кнопку ниже чтобы перейти:';
    
    bot.sendMessage(chatId, octagonMessage, { 
        parse_mode: 'HTML',
        disable_web_page_preview: false,
        reply_markup: {
            inline_keyboard: [
                [
                    { text: 'Перейти на сайт', url: 'https://octagon-students.ru/' }
                ]
            ]
        }
    });
});


bot.onText(/Команды БД/, (msg) => {
    const chatId = msg.chat.id;
    
    const dbCommandsMessage = 
        '<b>КОМАНДЫ ДЛЯ РАБОТЫ С БАЗОЙ ДАННЫХ</b>\n\n' +
        '<b>Основные команды:</b>\n' +
        '<code>/randomItem</code> - Получить случайный предмет\n' +
        '<code>/deleteItem [ID]</code> - Удалить предмет по ID\n' +
        '<code>/getItemById [ID]</code> - Получить предмет по ID\n\n' +
        '<b>Дополнительные команды:</b>\n' +
        '<code>/showAll</code> - Показать все предметы\n' +
        '<code>/addItem [название] [описание]</code> - Добавить новый предмет\n\n' +
        '<i>Нажмите на команду для быстрого доступа:</i>';
    
    bot.sendMessage(chatId, dbCommandsMessage, { 
        parse_mode: 'HTML',
        reply_markup: {
            inline_keyboard: [
                [
                    { text: 'RandomItem', callback_data: 'random_item_btn' },
                    { text: 'GetItemById', callback_data: 'get_by_id_menu' }
                ],
                [
                    { text: 'DeleteItem', callback_data: 'delete_menu' },
                    { text: 'ShowAll', callback_data: 'show_all_btn' }
                ]
            ]
        }
    });
});

bot.on('callback_query', async (callbackQuery) => {
    const msg = callbackQuery.message;
    const chatId = msg.chat.id;
    const data = callbackQuery.data;

    bot.answerCallbackQuery(callbackQuery.id);

    switch(data) {
        case 'random_item_btn':
            try {
                const item = await getRandomItem();
                
                if (item) {
                    const message = `<b>СЛУЧАЙНЫЙ ПРЕДМЕТ:</b>\n\n` +
                                  `<code>(${item.id}) - ${item.name}: ${item.desc}</code>\n\n` +
                                  `<i>Формат: (ID) - NAME: DESC</i>`;
                    
                    bot.sendMessage(chatId, message, { parse_mode: 'HTML' });
                } else {
                    bot.sendMessage(chatId, 'База данных пуста.');
                }
            } catch (error) {
                console.error('Ошибка при получении случайного предмета:', error);
                bot.sendMessage(chatId, 'Произошла ошибка.');
            }
            break;
            
        case 'show_all_btn':
            try {
                const items = await getAllItems();
                
                if (items.length === 0) {
                    return bot.sendMessage(chatId, 'База данных пуста.');
                }
                
                let message = `<b>БЫСТРЫЙ ПРОСМОТР (показано 5 из ${items.length}):</b>\n\n`;
                
                const displayItems = items.slice(0, 5);
                displayItems.forEach(item => {
                    message += `<b>${item.id}.</b> ${item.name}\n`;
                    message += `<i>${item.desc}</i>\n\n`;
                });
                
                if (items.length > 5) {
                    message += `<i>... и еще ${items.length - 5} предметов</i>\n\n`;
                }
                
                message += `<i>Используйте <code>/showAll</code> для полного списка</i>`;
                
                bot.sendMessage(chatId, message, { 
                    parse_mode: 'HTML',
                    reply_markup: {
                        inline_keyboard: [
                            [
                                { text: 'Полный список', callback_data: 'full_list' }
                            ]
                        ]
                    }
                });
            } catch (error) {
                console.error('Ошибка при получении предметов:', error);
                bot.sendMessage(chatId, 'Произошла ошибка.');
            }
            break;
            
        case 'full_list':
            bot.sendMessage(chatId, 'Используйте команду: /showAll');
            break;
            
        case 'get_by_id_menu':
            const getByIdMessage = 
                `<b>ПОИСК ПРЕДМЕТА ПО ID</b>\n\n` +
                `<b>Введите команду:</b>\n` +
                `<code>/getItemById [ID]</code>\n\n` +
                `<b>Пример:</b>\n` +
                `<code>/getItemById 1</code>`;
            
            bot.sendMessage(chatId, getByIdMessage, { parse_mode: 'HTML' });
            break;
            
        case 'delete_menu':
            const deleteMessage = 
                `<b>УДАЛЕНИЕ ПРЕДМЕТА ПО ID</b>\n\n` +
                `<b>Введите команду:</b>\n` +
                `<code>/deleteItem [ID]</code>\n\n` +
                `<b>Пример:</b>\n` +
                `<code>/deleteItem 1</code>\n\n` +
                `<i>Внимание: удаление необратимо</i>`;
            
            bot.sendMessage(chatId, deleteMessage, { parse_mode: 'HTML' });
            break;
            
        
        case 'author_btn':
            const authorMessage = 
                '<b>АВТОР БОТА:</b>\n\n' +
                '<b>ФИО:</b> Малюжанцева Вероника Владимировна\n\n' +
                '<i>Бот создан в учебных целях для демонстрации работы Telegram Bot API</i>';
            
            bot.sendMessage(chatId, authorMessage, { parse_mode: 'HTML' });
            break;
            
        case 'info_btn':
            const infoMessage = 
                '<b>ИНФОРМАЦИЯ О БОТЕ:</b>\n\n' +
                '<b>Имя бота:</b> OctagonTestBot\n' +
                '<b>Дата создания:</b> ' + new Date().toLocaleDateString('ru-RU') + '\n' +
                '<b>Цель создания:</b> Тест работоспособности и демонстрация функционала\n\n' +
                '<i>Бот создан в рамках учебного задания</i>';
            
            bot.sendMessage(chatId, infoMessage, { parse_mode: 'HTML' });
            break;
    }
});


bot.on('message', (msg) => {
    if (!msg.text) return;
    
    const chatId = msg.chat.id;
    const text = msg.text;
    
    
    console.log(`[${new Date().toLocaleTimeString()}] ${msg.from.first_name}: ${text}`);
    
    
    if (text.startsWith('/')) return;
    
    
    const response = 
        `Вы написали: "${text}"\n\n` +
        `Используйте команду <code>/help</code> чтобы увидеть список доступных команд.`;
    
    bot.sendMessage(chatId, response, { 
        parse_mode: 'HTML',
        reply_markup: {
            keyboard: [
                ['/help', '/info'],
                ['/avtor', '/octagon'],
                ['Команды БД']
            ],
            resize_keyboard: true
        }
    });
});

bot.on('polling_error', (error) => {
    console.error('Ошибка polling:', error.message);
});

console.log('='.repeat(60));
console.log(' OCTAGON TEST BOT С ИНТЕГРАЦИЕЙ MySQL ЗАПУЩЕН');
console.log('='.repeat(60));
console.log('Подключение к MySQL:', 'ChatBotTests');
console.log('Токен Telegram бота:', process.env.BOT_TOKEN ? 'Загружен' : 'Ошибка');
console.log('');
console.log('Инструкция по использованию:');
console.log('1. Найдите бота в Telegram');
console.log('2. Напишите /start для начала работы');
console.log('3. Используйте команды из меню или вводите их вручную');
console.log('');
console.log('Новые команды для работы с БД:');
console.log('• /randomItem - Случайный предмет');
console.log('• /deleteItem [ID] - Удалить предмет по ID');
console.log('• /getItemById [ID] - Получить предмет по ID');
console.log('• /showAll - Показать все предметы');
console.log('• /addItem [name] [desc] - Добавить новый предмет');
console.log('='.repeat(60));
console.log('Бот ожидает сообщений...');
