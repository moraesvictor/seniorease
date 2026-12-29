package br.com.seniorease.alarm

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Configuration
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequest
import androidx.work.PeriodicWorkRequest
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

class SyncWorker(context: Context, parameters: WorkerParameters) : Worker(context, parameters) {
  override fun doWork() =
    if (SyncEngine.run(applicationContext) == SyncEngine.Outcome.RETRY) Result.retry() else Result.success()
}

object SyncWork {
  private const val ONCE = "seniorease-sync"
  private const val REPEAT = "seniorease-sync-repeat"
  private val online = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

  fun repeat(context: Context) = schedule(context) {
    val request = PeriodicWorkRequest.Builder(SyncWorker::class.java, 1, TimeUnit.HOURS)
      .setConstraints(online)
      .setBackoffCriteria(BackoffPolicy.LINEAR, 1, TimeUnit.MINUTES)
      .build()
    it.enqueueUniquePeriodicWork(REPEAT, ExistingPeriodicWorkPolicy.KEEP, request)
  }

  fun retry(context: Context) = once(context, ExistingWorkPolicy.KEEP)

  fun deliver(context: Context) = once(context, ExistingWorkPolicy.REPLACE)

  fun cancel(context: Context) = schedule(context) {
    it.cancelUniqueWork(ONCE)
    it.cancelUniqueWork(REPEAT)
  }

  private fun once(context: Context, policy: ExistingWorkPolicy) = schedule(context) {
    val request = OneTimeWorkRequest.Builder(SyncWorker::class.java)
      .setConstraints(online)
      .setBackoffCriteria(BackoffPolicy.LINEAR, 30, TimeUnit.SECONDS)
      .build()
    it.enqueueUniqueWork(ONCE, policy, request)
  }

  private fun schedule(context: Context, action: (WorkManager) -> Unit) {
    if (!Vault.isUnlocked(context)) return
    val app = context.applicationContext
    if (!WorkManager.isInitialized()) WorkManager.initialize(app, Configuration.Builder().build())
    action(WorkManager.getInstance(app))
  }
}
