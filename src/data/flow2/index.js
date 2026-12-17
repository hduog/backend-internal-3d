// Các bài làm thêm sau 12 bài đầu. Mỗi file tự mang toạ độ bản đồ (map), 12 câu hỏi và phần ứng dụng thực tế.
import { deadlockOneRow } from './deadlockOneRow.js';
import { optimisticPessimistic } from './optimisticPessimistic.js';
import { pgLockUpdate } from './pgLockUpdate.js';
import { longTransaction } from './longTransaction.js';
import { walReplication } from './walReplication.js';
import { onlineDdl } from './onlineDdl.js';
import { afterIndex } from './afterIndex.js';
import { luaRedis } from './luaRedis.js';
import { oomCode } from './oomCode.js';
import { isolationLevel } from './isolationLevel.js';
import { ticketBooking } from './ticketBooking.js';
import { refreshRotation } from './refreshRotation.js';
import { tokenStorage } from './tokenStorage.js';
import { threadModel } from './threadModel.js';
import { dbFiles } from './dbFiles.js';
import { migrationFk } from './migrationFk.js';
import { rateLimitRedis } from './rateLimitRedis.js';
import { fulltextSearch } from './fulltextSearch.js';
import { pagination } from './pagination.js';
import { kafkaConsumer } from './kafkaConsumer.js';
import { kafkaStreams } from './kafkaStreams.js';
import { outboxExactlyOnce } from './outboxExactlyOnce.js';

export const NEW_LESSONS = [deadlockOneRow, optimisticPessimistic, pgLockUpdate, longTransaction, walReplication, onlineDdl, afterIndex, luaRedis, oomCode, isolationLevel, ticketBooking, refreshRotation, tokenStorage, threadModel, dbFiles, migrationFk, rateLimitRedis, fulltextSearch, pagination, kafkaConsumer, kafkaStreams, outboxExactlyOnce];
